'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';
import { saveObservationsSchema } from './schemas';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'not_available' };

export async function saveObservationValuesAction(input: unknown): Promise<ActionResult<{ saved: number }>> {
  const parsed = saveObservationsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('observer', 'teacher');
  const supabase = await createClient();

  const { data: session } = await supabase.from('sessions')
    .select('id,class_id,status,approved_at').eq('id', parsed.data.sessionId).maybeSingle();
  if (!session) return { ok: false, error: 'not_available' };
  if (session.approved_at) return { ok: false, error: 'session_locked' };
  if (user.role === 'teacher') {
    const { data: owned } = await supabase.from('sessions').select('id').eq('id', session.id).eq('teacher_id', user.id).maybeSingle();
    if (!owned) return { ok: false, error: 'permission_denied' };
  } else {
    const { data: assignment } = await supabase.from('class_assignments')
      .select('profile_id').eq('profile_id', user.id).eq('class_id', session.class_id).eq('role', 'observer').maybeSingle();
    if (!assignment) return { ok: false, error: 'permission_denied' };
  }
  if (!parsed.data.records.length) return { ok: true, data: { saved: 0 } };

  const slotIds = [...new Set(parsed.data.records.map((record) => record.slotId))];
  const { data: slots } = await supabase.from('observation_slots').select('id').eq('session_id', session.id).in('id', slotIds);
  if (!slots || slots.length !== slotIds.length) return { ok: false, error: 'not_available' };

  // `source` added by the Task 7A migration; intersection keeps this typed
  // whether or not generated types include it yet.
  const rows: (Database['public']['Tables']['observations']['Insert'] & { source: 'online' | 'paper' })[] = parsed.data.records.map((record) => ({
    session_id: session.id,
    slot_id: record.slotId,
    student_id: record.studentId,
    observer_id: user.id,
    value: record.value,
    source: parsed.data.source,
  }));
  const { error } = await supabase.from('observations').upsert(rows, { onConflict: 'slot_id,student_id' });
  if (error) return { ok: false, error: error.code === '42501' ? 'permission_denied' : 'save_failed' };
  revalidatePath(`/observer/sessions/${session.id}`);
  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: { saved: parsed.data.records.length } };
}
