'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { findByClientRequestId, loadObserverSession } from '@/lib/supabase/client-request';
import { qualitativeNoteSchema } from './schemas';
import type { Database } from '@/types/database';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'already_exists' };

export async function createQualitativeNoteAction(input: unknown): Promise<ActionResult<{ id: string; duplicate: boolean }>> {
  const parsed = qualitativeNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('observer');
  const supabase = await createClient();
  const session = await loadObserverSession(supabase, user.id, parsed.data.sessionId);
  if (!session) return { ok: false, error: 'permission_denied' };
  if (session.approved_at) return { ok: false, error: 'session_locked' };

  const existing = await findByClientRequestId(supabase, 'qualitative_notes', parsed.data.clientRequestId);
  if (existing) {
    return existing.session_id === session.id
      ? { ok: true, data: { id: existing.id, duplicate: true } }
      : { ok: false, error: 'already_exists' };
  }

  const row: Database['public']['Tables']['qualitative_notes']['Insert'] & { client_request_id: string } = {
    session_id: session.id,
    student_id: parsed.data.studentId,
    axis: parsed.data.axis,
    station: parsed.data.station,
    observed: parsed.data.observed,
    interpretation: parsed.data.interpretation,
    author_id: user.id,
    client_request_id: parsed.data.clientRequestId,
  };
  const { data, error } = await supabase.from('qualitative_notes').insert(row).select('id').maybeSingle();
  if (error) {
    if (error.code === '23505') {
      const raced = await findByClientRequestId(supabase, 'qualitative_notes', parsed.data.clientRequestId);
      if (raced && raced.session_id === session.id) return { ok: true, data: { id: raced.id, duplicate: true } };
      return { ok: false, error: 'already_exists' };
    }
    return { ok: false, error: error.code === '42501' ? 'permission_denied' : 'save_failed' };
  }
  revalidatePath(`/observer/sessions/${session.id}`);
  revalidatePath(`/teacher/sessions/${session.id}`);
  revalidatePath('/supervisor');
  return { ok: true, data: { id: data?.id ?? '', duplicate: false } };
}
