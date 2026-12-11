'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { findByClientRequestId, loadObserverSession } from '@/lib/supabase/client-request';
import { createRedirectionSchema } from './schemas';
import type { Database } from '@/types/database';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'not_available' | 'already_exists' };

export async function createRedirectionAction(input: unknown): Promise<ActionResult<{ id: string; duplicate: boolean }>> {
  const parsed = createRedirectionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('observer');
  const supabase = await createClient();
  const session = await loadObserverSession(supabase, user.id, parsed.data.sessionId);
  if (!session) return { ok: false, error: 'permission_denied' };
  if (session.approved_at) return { ok: false, error: 'session_locked' };

  const existing = await findByClientRequestId(supabase, 'redirections', parsed.data.clientRequestId);
  if (existing) {
    return existing.session_id === session.id
      ? { ok: true, data: { id: existing.id, duplicate: true } }
      : { ok: false, error: 'already_exists' };
  }

  const row: Database['public']['Tables']['redirections']['Insert'] & { client_request_id: string } = {
    session_id: session.id,
    at_time: parsed.data.atTime.length === 5 ? `${parsed.data.atTime}:00` : parsed.data.atTime,
    student_id: parsed.data.isGroup ? null : parsed.data.studentId,
    is_group: parsed.data.isGroup,
    station: parsed.data.station,
    reason: parsed.data.reason,
    observer_id: user.id,
    excluded_type: parsed.data.excludedType,
    client_request_id: parsed.data.clientRequestId,
  };
  const { data, error } = await supabase.from('redirections').insert(row).select('id').maybeSingle();
  if (error) {
    if (error.code === '23505') {
      const raced = await findByClientRequestId(supabase, 'redirections', parsed.data.clientRequestId);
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
