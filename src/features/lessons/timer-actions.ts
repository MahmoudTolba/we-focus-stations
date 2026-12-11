'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { timerActionSchema, type TimerActionInput } from './timer-schemas';

export type TimerActionResult = { ok: true; data: { serverNow: string } } | { ok: false; error: 'invalid_input' | 'forbidden' | 'invalid_transition' | 'rotation_incomplete' | 'reason_required' | 'timer_failed' };

export async function runTimerAction(input: unknown): Promise<TimerActionResult> {
  const parsed = timerActionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher');
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase.from('sessions')
    .select('id').eq('id', parsed.data.sessionId).eq('teacher_id', user.id).maybeSingle();
  if (sessionError || !session) return { ok: false, error: 'forbidden' };

  const action = parsed.data as TimerActionInput;
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    name: 'transition_session_timer',
    args: { p_session_id: string; p_action: string; p_station_minutes: number | null; p_reason: string | null },
  ) => Promise<{ data: { server_now?: string } | null; error: { code: string } | null }>;
  const { data, error } = await rpc('transition_session_timer', {
    p_session_id: action.sessionId,
    p_action: action.action,
    p_station_minutes: 'stationMinutes' in action ? action.stationMinutes : null,
    p_reason: action.reason ?? null,
  });
  if (error) {
    if (error.code === '42501') return { ok: false, error: 'forbidden' };
    if (error.code === '22023') return { ok: false, error: 'invalid_input' };
    if (error.code === 'P0002') return { ok: false, error: 'reason_required' };
    if (error.code === '23514') return { ok: false, error: 'rotation_incomplete' };
    if (error.code === '55000') return { ok: false, error: 'invalid_transition' };
    return { ok: false, error: 'timer_failed' };
  }
  revalidatePath(`/teacher/sessions/${action.sessionId}/run`);
  revalidatePath(`/display/${action.sessionId}`);
  return { ok: true, data: { serverNow: data?.server_now ?? new Date().toISOString() } };
}
