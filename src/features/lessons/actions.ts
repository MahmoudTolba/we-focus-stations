'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';
import { canTransition } from './planning';
import { attendanceSchema, copyActivitiesSchema, createTemplateSchema, quickEntryRowSchema, sessionSchema, sessionTransitionSchema } from './schemas';
import { quickEntryRequestId, validateQuickEntryRow } from './quick-entry';

type Result<T> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'save_failed' | 'session_locked' | 'invalid_transition' | 'source_unavailable' | 'absent_student' | 'invalid_row' };

async function isAssignedTeacher(supabase: Awaited<ReturnType<typeof createClient>>, teacherId: string, classId: string) {
  const { data, error } = await supabase.from('class_assignments').select('profile_id')
    .eq('profile_id', teacherId).eq('class_id', classId).eq('role', 'teacher').maybeSingle();
  return !error && !!data;
}

export async function createSessionAction(input: unknown): Promise<Result<{ id: string }>> {
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin');
  const supabase = await createClient();
  const teacherId = user.role === 'teacher' ? user.id : parsed.data.teacherId;
  if (user.role === 'admin' && !await isAssignedTeacher(supabase, teacherId, parsed.data.classId)) return { ok: false, error: 'permission_denied' };
  const { data, error } = await supabase.from('sessions').insert({
    lesson_title: parsed.data.lessonTitle, session_date: parsed.data.sessionDate, class_id: parsed.data.classId,
    teacher_id: teacherId, measurement_type: parsed.data.measurementType, mode: parsed.data.mode,
    start_time: parsed.data.startTime, end_time: parsed.data.endTime, status: 'draft',
  }).select('id').single();
  if (error || !data) return { ok: false, error: error?.code === '42501' ? 'permission_denied' : 'save_failed' };
  revalidatePath('/teacher'); revalidatePath('/teacher/sessions');
  return { ok: true, data: { id: data.id } };
}

export async function updateSessionAction(input: unknown): Promise<Result<null>> {
  const parsed = sessionSchema.extend({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin');
  const supabase = await createClient();
  const teacherId = user.role === 'teacher' ? user.id : parsed.data.teacherId;
  if (user.role === 'admin' && !await isAssignedTeacher(supabase, teacherId, parsed.data.classId)) return { ok: false, error: 'permission_denied' };
  const query = supabase.from('sessions').update({
    lesson_title: parsed.data.lessonTitle, session_date: parsed.data.sessionDate, class_id: parsed.data.classId,
    teacher_id: teacherId,
    measurement_type: parsed.data.measurementType, mode: parsed.data.mode,
    start_time: parsed.data.startTime, end_time: parsed.data.endTime,
  }).eq('id', parsed.data.id).in('status', ['draft', 'ready']).is('approved_at', null);
  const { error } = await query;
  if (error) return { ok: false, error: error.code === '42501' ? 'session_locked' : 'save_failed' };
  revalidatePath('/teacher/sessions'); revalidatePath(`/teacher/sessions/${parsed.data.id}`);
  return { ok: true, data: null };
}

export async function transitionSessionAction(input: unknown): Promise<Result<{ status: 'ready' | 'running' | 'finished' }>> {
  const parsed = sessionTransitionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin');
  const supabase = await createClient();
  const query = supabase.from('sessions').select('status,teacher_id,approved_at').eq('id', parsed.data.sessionId).maybeSingle();
  const { data: current, error: readError } = await query;
  if (readError || !current) return { ok: false, error: 'source_unavailable' };
  if (user.role === 'teacher' && current.teacher_id !== user.id) return { ok: false, error: 'permission_denied' };
  if (current.approved_at || !canTransition(current.status, parsed.data.status)) return { ok: false, error: current.approved_at ? 'session_locked' : 'invalid_transition' };
  // Live transitions (running/finished) must go through the timer RPC: the
  // DB guard rejects direct status updates for those states (Task H3 fix).
  if (parsed.data.status === 'ready') {
    const { error } = await supabase.from('sessions').update({ status: parsed.data.status }).eq('id', parsed.data.sessionId).eq('status', current.status).is('approved_at', null);
    if (error) return { ok: false, error: 'save_failed' };
  } else {
    const callTimerRpc = supabase.rpc.bind(supabase) as unknown as (
      name: 'transition_session_timer',
      args: { p_session_id: string; p_action: string; p_station_minutes: number | null; p_reason: string | null },
    ) => Promise<{ error: { code: string } | null }>;
    const { error } = await callTimerRpc('transition_session_timer', {
      p_session_id: parsed.data.sessionId,
      p_action: parsed.data.status === 'running' ? 'start' : 'finish',
      // Default station length for detail-page starts; the run page can adjust it.
      p_station_minutes: parsed.data.status === 'running' ? 7 : null,
      p_reason: null,
    });
    if (error) return { ok: false, error: error.code === '23514' ? 'invalid_transition' : 'save_failed' };
  }
  revalidatePath('/teacher'); revalidatePath('/teacher/sessions'); revalidatePath(`/teacher/sessions/${parsed.data.sessionId}`);
  return { ok: true, data: { status: parsed.data.status } };
}

export async function assignGroupsAction(input: unknown): Promise<Result<null>> {
  const parsed = z.object({ sessionId: z.uuid(), groups: z.array(z.object({ name: z.enum(['A', 'B', 'C']), studentIds: z.array(z.uuid()) })).length(3) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('teacher', 'admin');
  const supabase = await createClient();
  // Bind: an extracted supabase.rpc reference loses `this` (supabase-js reads this.rest).
  const callGroupRpc = supabase.rpc.bind(supabase) as unknown as (name: 'set_session_groups', args: { p_session_id: string; p_groups: { name: 'A' | 'B' | 'C'; students: string[] }[] }) => Promise<{ error: { code: string } | null }>;
  const { error } = await callGroupRpc('set_session_groups', { p_session_id: parsed.data.sessionId, p_groups: parsed.data.groups.map(({ name, studentIds }) => ({ name, students: studentIds })) });
  if (error) return { ok: false, error: error.code === '42501' ? 'session_locked' : 'save_failed' };
  revalidatePath(`/teacher/sessions/${parsed.data.sessionId}`);
  return { ok: true, data: null };
}

type ActivityContent = {
  station: Database['public']['Enums']['station_code']; title: string; instructions: string;
  duration_min: number; materials: string; steps: string; safety_rules: string;
  external_url: string | null; kahoot_url: string | null;
  questions?: QuestionContent[];
};
type QuestionContent = {
  type: Database['public']['Enums']['question_type']; body: string;
  options: Database['public']['Tables']['questions']['Row']['options'];
  correct_answer: Database['public']['Tables']['questions']['Row']['correct_answer'];
  feedback: string | null; points: number; display_order: number;
};

function toActivityContent(row: Record<string, unknown>): ActivityContent {
  return {
    station: row.station as ActivityContent['station'],
    title: String(row.title ?? ''),
    instructions: String(row.instructions ?? ''),
    duration_min: Number(row.duration_min ?? 7),
    materials: String(row.materials ?? ''),
    steps: String(row.steps ?? ''),
    safety_rules: String(row.safety_rules ?? ''),
    external_url: typeof row.external_url === 'string' ? row.external_url : null,
    kahoot_url: typeof row.kahoot_url === 'string' ? row.kahoot_url : null,
  };
}

// Copies activity content and its questions into the target session.
// Student results (submissions, scores, participation, completion) and
// uploaded files are never copied (FR-04 / FR-10).
async function insertCopiedActivities(
  supabase: Awaited<ReturnType<typeof createClient>>, targetSessionId: string, userId: string, activities: ActivityContent[],
) {
  if (!activities.length) return true;
  const rows = activities.map((activity) => ({
    station: activity.station, title: activity.title, instructions: activity.instructions,
    duration_min: activity.duration_min, materials: activity.materials, steps: activity.steps,
    safety_rules: activity.safety_rules, external_url: activity.external_url, kahoot_url: activity.kahoot_url,
    session_id: targetSessionId, created_by: userId,
  }));
  const { error } = await supabase.from('activities').upsert(rows as unknown as Database['public']['Tables']['activities']['Insert'][], { onConflict: 'session_id,station' });
  if (error) return false;
  const { data: targets, error: targetError } = await supabase.from('activities').select('id,station').eq('session_id', targetSessionId);
  if (targetError || !targets) return false;
  const idByStation = new Map(targets.map((activity) => [activity.station, activity.id]));
  for (const activity of activities) {
    const targetActivityId = idByStation.get(activity.station);
    const questions = activity.questions ?? [];
    if (!targetActivityId || !questions.length) continue;
    const { error: deleteError } = await supabase.from('questions').delete().eq('activity_id', targetActivityId);
    if (deleteError) return false;
    const { error: insertError } = await supabase.from('questions').insert(questions.map((question, index) => ({
      activity_id: targetActivityId, type: question.type, body: question.body, options: question.options,
      correct_answer: question.correct_answer, feedback: question.feedback,
      points: question.points, display_order: question.display_order || index + 1,
    })) as unknown as Database['public']['Tables']['questions']['Insert'][]);
    if (insertError) return false;
  }
  return true;
}

async function fetchActivityContent(supabase: Awaited<ReturnType<typeof createClient>>, sessionId: string): Promise<ActivityContent[] | null> {
  const { data: activities, error } = await supabase.from('activities').select('*').eq('session_id', sessionId);
  if (error) return null;
  const rows = (activities ?? []) as unknown as Record<string, unknown>[];
  const ids = rows.map((row) => String(row.id));
  const { data: questions } = ids.length
    ? await supabase.from('questions').select('*').in('activity_id', ids).order('display_order')
    : { data: [] };
  const byActivity = new Map<string, QuestionContent[]>();
  for (const question of (questions ?? []) as unknown as (QuestionContent & { activity_id: string })[]) {
    const list = byActivity.get(question.activity_id) ?? [];
    list.push(question);
    byActivity.set(question.activity_id, list);
  }
  return rows.map((row) => ({ ...toActivityContent(row), questions: byActivity.get(String(row.id)) ?? [] }));
}

export async function createSessionTemplateAction(input: unknown): Promise<Result<{ id: string }>> {
  const parsed = createTemplateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin');
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase.from('sessions').select('id,class_id,teacher_id,lesson_title').eq('id', parsed.data.sessionId).maybeSingle();
  if (sessionError || !session || (user.role === 'teacher' && session.teacher_id !== user.id)) return { ok: false, error: 'source_unavailable' };
  const activities = await fetchActivityContent(supabase, session.id);
  if (!activities) return { ok: false, error: 'save_failed' };
  const { data, error } = await supabase.from('session_templates').insert({
    created_by: user.id, class_id: session.class_id, name: parsed.data.name, lesson_title: session.lesson_title,
    configuration: { activities },
  }).select('id').single();
  if (error || !data) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: { id: data.id } };
}

export async function copySessionActivitiesAction(input: unknown): Promise<Result<{ copied: number }>> {
  const parsed = copyActivitiesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin');
  const supabase = await createClient();
  const { data: sessions, error: sessionsError } = await supabase.from('sessions').select('id,status,approved_at,teacher_id').in('id', [parsed.data.targetSessionId, parsed.data.sourceSessionId]);
  if (sessionsError || sessions?.length !== 2) return { ok: false, error: 'source_unavailable' };
  const target = sessions.find((item) => item.id === parsed.data.targetSessionId)!;
  const source = sessions.find((item) => item.id === parsed.data.sourceSessionId)!;
  if (user.role === 'teacher' && (target.teacher_id !== user.id || source.teacher_id !== user.id)) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(target.status) || target.approved_at) return { ok: false, error: 'session_locked' };
  const activities = await fetchActivityContent(supabase, source.id);
  if (!activities) return { ok: false, error: 'source_unavailable' };
  if (!await insertCopiedActivities(supabase, target.id, user.id, activities)) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${target.id}`);
  return { ok: true, data: { copied: activities.length } };
}

export async function copyTemplateActivitiesAction(input: unknown): Promise<Result<{ copied: number }>> {
  const parsed = z.object({ targetSessionId: z.uuid(), templateId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin'); const supabase = await createClient();
  const [{ data: target }, { data: template }] = await Promise.all([
    supabase.from('sessions').select('id,status,approved_at,teacher_id,class_id').eq('id', parsed.data.targetSessionId).maybeSingle(),
    supabase.from('session_templates').select('id,configuration,created_by,class_id').eq('id', parsed.data.templateId).maybeSingle(),
  ]);
  if (!target || !template) return { ok: false, error: 'source_unavailable' };
  if (user.role === 'teacher' && (target.teacher_id !== user.id || template.created_by !== user.id && template.class_id !== target.class_id)) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(target.status) || target.approved_at) return { ok: false, error: 'session_locked' };
  const questionSchema = z.object({
    type: z.enum(['mcq', 'true_false', 'open']), body: z.string().min(1), options: z.unknown().nullable().optional(),
    correct_answer: z.unknown().nullable().optional(), feedback: z.string().nullable().optional(),
    points: z.number().min(0).max(500), display_order: z.number().int().min(1).optional(),
  });
  const activityListSchema = z.array(z.object({
    station: z.enum(['digital', 'movement', 'writing']), title: z.string().min(1), instructions: z.string(),
    duration_min: z.number().int().min(1).max(60), external_url: z.string().nullable().optional(),
    kahoot_url: z.string().nullable().optional(), materials: z.string().optional(), steps: z.string().optional(),
    safety_rules: z.string().optional(), questions: z.array(questionSchema).optional(),
  }));
  const configuration = z.object({ activities: activityListSchema }).safeParse(template.configuration);
  if (!configuration.success) return { ok: false, error: 'source_unavailable' };
  const activities: ActivityContent[] = configuration.data.activities.map((activity) => ({
    station: activity.station, title: activity.title, instructions: activity.instructions,
    duration_min: activity.duration_min, materials: activity.materials ?? '', steps: activity.steps ?? '',
    safety_rules: activity.safety_rules ?? '', external_url: activity.external_url ?? null,
    kahoot_url: activity.kahoot_url ?? null,
    questions: (activity.questions ?? []).map((question, questionIndex) => ({
      type: question.type, body: question.body,
      options: (question.options ?? null) as QuestionContent['options'],
      correct_answer: (question.correct_answer ?? null) as QuestionContent['correct_answer'],
      feedback: question.feedback ?? null, points: question.points,
      display_order: question.display_order ?? questionIndex + 1,
    })),
  }));
  if (!await insertCopiedActivities(supabase, target.id, user.id, activities)) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${target.id}`);
  return { ok: true, data: { copied: configuration.data.activities.length } };
}

export async function saveAttendanceAction(input: unknown): Promise<Result<{ saved: number }>> {
  const parsed = attendanceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'admin'); const supabase = await createClient();
  const ids = parsed.data.records.map((item) => item.studentId);
  if (new Set(ids).size !== ids.length) return { ok: false, error: 'invalid_input' };
  const { data: session, error: sessionError } = await supabase.from('sessions').select('id,teacher_id,class_id,status,approved_at').eq('id', parsed.data.sessionId).maybeSingle();
  if (sessionError || !session) return { ok: false, error: 'source_unavailable' };
  if (user.role === 'teacher' && session.teacher_id !== user.id) return { ok: false, error: 'permission_denied' };
  if (session.approved_at || session.status === 'finished') return { ok: false, error: 'session_locked' };
  const { data: students, error: studentError } = await supabase.from('students').select('id').eq('class_id', session.class_id).in('id', ids);
  if (studentError || (students?.length ?? 0) !== ids.length) return { ok: false, error: 'invalid_input' };
  if (parsed.data.records.length) {
    const { error } = await supabase.from('attendance').upsert(parsed.data.records.map(({ studentId, status }) => ({ session_id: session.id, student_id: studentId, status, recorded_by: user.id })), { onConflict: 'session_id,student_id' });
    if (error) return { ok: false, error: error.code === '23514' ? 'session_locked' : 'save_failed' };
  }
  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: { saved: parsed.data.records.length } };
}

// FR-18: one quick-entry row (attendance + individual-task completion +
// test score). Idempotent: attendance/completion upsert on their unique
// keys; the score uses a deterministic client_request_id so re-saving the
// identical row returns the existing attempt instead of duplicating it.
export async function saveQuickEntryRowAction(input: unknown): Promise<Result<{ saved: true }>> {
  const parsed = quickEntryRowSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  if (validateQuickEntryRow(parsed.data)) return { ok: false, error: 'invalid_row' };
  const user = await requireRole('teacher', 'admin');
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase.from('sessions').select('id,teacher_id,class_id,status,approved_at').eq('id', parsed.data.sessionId).maybeSingle();
  if (sessionError || !session) return { ok: false, error: 'source_unavailable' };
  if (user.role === 'teacher' && session.teacher_id !== user.id) return { ok: false, error: 'permission_denied' };
  if (user.role === 'admin' && !await isAssignedTeacher(supabase, user.id, session.class_id)) return { ok: false, error: 'permission_denied' };
  if (session.approved_at || session.status === 'finished') return { ok: false, error: 'session_locked' };
  if (parsed.data.assessmentId) {
    const { data: assessment } = await supabase.from('assessments').select('id').eq('id', parsed.data.assessmentId).eq('session_id', session.id).maybeSingle();
    if (!assessment) return { ok: false, error: 'invalid_row' };
  }

  if (parsed.data.attendance) {
    const { error } = await supabase.from('attendance').upsert({
      session_id: session.id, student_id: parsed.data.studentId, status: parsed.data.attendance, recorded_by: user.id,
    }, { onConflict: 'session_id,student_id' });
    if (error) return { ok: false, error: error.code === '42501' ? 'permission_denied' : 'save_failed' };
  }

  if (parsed.data.completed !== null || parsed.data.score !== null) {
    let effectiveAttendance = parsed.data.attendance;
    if (!effectiveAttendance) {
      const { data: existing } = await supabase.from('attendance')
        .select('status').eq('session_id', session.id).eq('student_id', parsed.data.studentId).maybeSingle();
      effectiveAttendance = existing?.status ?? null;
    }
    if (effectiveAttendance !== 'present') return { ok: false, error: 'absent_student' };
  }

  if (parsed.data.completed !== null) {
    const { error } = await supabase.from('individual_task_completion').upsert({
      session_id: session.id, student_id: parsed.data.studentId,
      completed: parsed.data.completed, on_time: parsed.data.completed ? (parsed.data.onTime ?? false) : false,
      recorded_by: user.id,
    }, { onConflict: 'session_id,student_id' });
    if (error) return { ok: false, error: error.code === '42501' ? 'permission_denied' : 'save_failed' };
  }

  if (parsed.data.score !== null && parsed.data.assessmentId) {
    const callRpc = supabase.rpc.bind(supabase) as unknown as (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;
    const { error } = await callRpc('record_paper_assessment_result', {
      p_assessment_id: parsed.data.assessmentId,
      p_student_id: parsed.data.studentId,
      p_client_request_id: quickEntryRequestId(parsed.data.assessmentId, parsed.data.studentId, parsed.data.score),
      p_score: parsed.data.score,
      p_source: 'paper',
    });
    if (error) {
      return { ok: false, error: error.code === '23514' ? 'absent_student' : error.code === '42501' ? 'permission_denied' : error.code === '22023' ? 'invalid_row' : 'save_failed' };
    }
  }

  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: { saved: true } };
}
