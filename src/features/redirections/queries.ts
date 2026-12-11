import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { RedirectionItem } from './types';

async function withStudentCodes(rows: Omit<RedirectionItem, 'student_code'>[]): Promise<RedirectionItem[]> {
  const supabase = await createClient();
  const ids = [...new Set(rows.map((row) => row.student_id).filter((id): id is string => id != null))];
  const { data: students } = ids.length
    ? await supabase.from('students').select('id,code').in('id', ids)
    : { data: [] };
  const codeById = new Map((students ?? []).map((student) => [student.id, student.code]));
  return rows.map((row) => ({ ...row, student_code: row.student_id ? codeById.get(row.student_id) ?? null : null }));
}

export async function getSessionRedirections(sessionId: string): Promise<RedirectionItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('redirections')
    .select('id,at_time,student_id,is_group,station,reason,excluded_type,in_window,created_at')
    .eq('session_id', sessionId).order('at_time', { ascending: false }).limit(200);
  return withStudentCodes(data ?? []);
}

// RLS restricts rows to assigned classes for supervisors/teachers.
export async function getRecentRedirections(limit = 20): Promise<RedirectionItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('redirections')
    .select('id,at_time,student_id,is_group,station,reason,excluded_type,in_window,created_at')
    .order('created_at', { ascending: false }).limit(limit);
  return withStudentCodes(data ?? []);
}
