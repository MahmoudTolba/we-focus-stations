import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { observationKey } from './buffer';
import type { ObservationValue } from './schemas';
import type { ObservationStudent } from './types';

export type ObservationWorkspace = {
  slots: { id: string; slot_time: string }[];
  students: ObservationStudent[];
  values: Record<string, ObservationValue>;
};

export async function getObservationWorkspace(sessionId: string): Promise<ObservationWorkspace> {
  const supabase = await createClient();
  const [{ data: slots }, { data: attendance }, { data: observations }] = await Promise.all([
    supabase.from('observation_slots').select('id,slot_time').eq('session_id', sessionId).order('slot_time'),
    supabase.from('attendance').select('student_id,status').eq('session_id', sessionId).eq('status', 'present'),
    supabase.from('observations').select('slot_id,student_id,value').eq('session_id', sessionId),
  ]);
  const presentIds = (attendance ?? []).map((row) => row.student_id);
  const { data: students } = presentIds.length
    ? await supabase.from('students').select('id,code,display_name').in('id', presentIds).order('code')
    : { data: [] };
  const values: Record<string, ObservationValue> = {};
  for (const row of observations ?? []) values[observationKey(row.slot_id, row.student_id)] = row.value;
  return { slots: slots ?? [], students: (students ?? []) as ObservationStudent[], values };
}
