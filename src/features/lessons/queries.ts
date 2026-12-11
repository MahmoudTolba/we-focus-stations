import 'server-only';
import { createClient } from '@/lib/supabase/server';

export async function getTeacherSessions(teacherId: string, filters: { status?: string; classId?: string; page?: number; admin?: boolean } = {}) {
  const supabase = await createClient();
  let query = supabase.from('sessions').select('id,lesson_title,session_date,start_time,end_time,status,mode,measurement_type,class_id', { count: 'exact' });
  if (!filters.admin) query = query.eq('teacher_id', teacherId);
  if (filters.status) query = query.eq('status', filters.status as 'draft' | 'ready' | 'running' | 'finished');
  if (filters.classId) query = query.eq('class_id', filters.classId);
  const page = Number.isFinite(filters.page) ? Math.max(1, Math.floor(filters.page ?? 1)) : 1;
  return query.order('session_date', { ascending: false }).range((page - 1) * 10, page * 10 - 1);
}

export async function getSessionPlanning(sessionId: string) {
  const supabase = await createClient();
  const [session, roster, groups, members, rotations, activities, templates, sessions, attendance] = await Promise.all([
    supabase.from('sessions').select('id,class_id,teacher_id,lesson_title,session_date,start_time,end_time,measurement_type,mode,status,approved_at').eq('id', sessionId).maybeSingle(),
    supabase.from('sessions').select('class_id').eq('id', sessionId).maybeSingle().then(async ({ data }) => data ? supabase.from('students').select('id,code,display_name').eq('class_id', data.class_id).order('code') : { data: null, error: null }),
    supabase.from('groups').select('id,name,display_order').eq('session_id', sessionId).order('display_order'),
    supabase.from('group_members').select('group_id,student_id').eq('session_id', sessionId),
    supabase.from('rotations').select('group_id,round,station').eq('session_id', sessionId).order('round'),
    supabase.from('activities').select('id,title,station').eq('session_id', sessionId),
    supabase.from('session_templates').select('id,name,lesson_title').order('created_at', { ascending: false }).limit(50),
    supabase.from('sessions').select('id,lesson_title').order('session_date', { ascending: false }).limit(50),
    supabase.from('attendance').select('student_id,status').eq('session_id', sessionId),
  ]);
  return { session: session.data, roster: roster.data ?? [], groups: groups.data ?? [], members: members.data ?? [], rotations: rotations.data ?? [], activities: activities.data ?? [], templates: templates.data ?? [], sessions: sessions.data ?? [], attendance: attendance.data ?? [] };
}

export type QuickEntryAssessment = { id: string; kind: 'pre' | 'post'; version: number };
export type QuickEntryData = {
  assessments: QuickEntryAssessment[];
  scoreByAssessment: Record<string, Record<string, number>>;
  completions: Record<string, { completed: boolean; on_time: boolean }>;
};

export async function getQuickEntryData(sessionId: string): Promise<QuickEntryData> {
  const supabase = await createClient();
  const [{ data: assessments }, { data: completions }] = await Promise.all([
    supabase.from('assessments').select('id,kind,version,created_at').eq('session_id', sessionId).in('kind', ['pre', 'post']).order('created_at', { ascending: false }),
    supabase.from('individual_task_completion').select('student_id,completed,on_time').eq('session_id', sessionId),
  ]);
  const testAssessments = ((assessments ?? []).filter((a) => a.kind === 'pre' || a.kind === 'post')) as (QuickEntryAssessment & { created_at: string })[];
  const { data: scores } = testAssessments.length
    ? await supabase.from('scores').select('assessment_id,student_id,score').in('assessment_id', testAssessments.map((a) => a.id))
    : { data: [] };
  const scoreByAssessment: Record<string, Record<string, number>> = {};
  for (const row of scores ?? []) {
    (scoreByAssessment[row.assessment_id] ??= {})[row.student_id] = row.score;
  }
  const completionMap: QuickEntryData['completions'] = {};
  for (const row of completions ?? []) completionMap[row.student_id] = { completed: row.completed, on_time: row.on_time };
  return { assessments: testAssessments, scoreByAssessment, completions: completionMap };
}
