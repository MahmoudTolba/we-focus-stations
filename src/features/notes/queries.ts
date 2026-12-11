import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { QualitativeNoteItem } from './types';

async function withStudentCodes(rows: Omit<QualitativeNoteItem, 'student_code'>[]): Promise<QualitativeNoteItem[]> {
  const supabase = await createClient();
  const ids = [...new Set(rows.map((row) => row.student_id).filter((id): id is string => id != null))];
  const { data: students } = ids.length
    ? await supabase.from('students').select('id,code').in('id', ids)
    : { data: [] };
  const codeById = new Map((students ?? []).map((student) => [student.id, student.code]));
  return rows.map((row) => ({ ...row, student_code: row.student_id ? codeById.get(row.student_id) ?? null : null }));
}

export async function getSessionQualitativeNotes(sessionId: string): Promise<QualitativeNoteItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('qualitative_notes')
    .select('id,axis,student_id,station,observed,interpretation,created_at')
    .eq('session_id', sessionId).order('created_at', { ascending: false }).limit(200);
  return withStudentCodes(data ?? []);
}

export async function getRecentQualitativeNotes(limit = 20): Promise<QualitativeNoteItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('qualitative_notes')
    .select('id,axis,student_id,station,observed,interpretation,created_at')
    .order('created_at', { ascending: false }).limit(limit);
  return withStudentCodes(data ?? []);
}
