'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import {
  assessmentQuestionsSchema, assessmentSchema, closeAssessmentSchema, gradeSubmissionSchema,
  individualTaskSchema, manualResultSchema, submitAssessmentSchema, taskCompletionSchema,
} from './schemas';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'test_not_ready' | 'points_must_total_ten' | 'not_available' };
type Rpc = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;
function callRpc(supabase: Awaited<ReturnType<typeof createClient>>, name: string, args: Record<string, unknown>) {
  return (supabase.rpc as unknown as Rpc)(name, args);
}

export async function createAssessmentAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = assessmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', parsed.data.sessionId).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const { data: previous } = await supabase.from('assessments').select('version').eq('session_id', session.id).eq('kind', parsed.data.kind).order('version', { ascending: false }).limit(1);
  const version = (previous?.[0]?.version ?? 0) + 1;
  const { data, error } = await supabase.from('assessments').insert({ session_id: session.id, kind: parsed.data.kind, total_points: 10, created_by: user.id, version }).select('id').single();
  if (error || !data) return { ok: false, error: error?.code === '42501' ? 'permission_denied' : 'save_failed' };
  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: { id: data.id } };
}

export async function saveAssessmentQuestionsAction(input: unknown): Promise<ActionResult> {
  const parsed = assessmentQuestionsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: assessment } = await supabase.from('assessments').select('id,session_id,is_closed').eq('id', parsed.data.assessmentId).maybeSingle();
  if (!assessment) return { ok: false, error: 'permission_denied' };
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', assessment.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (assessment.is_closed || !['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const total = parsed.data.questions.reduce((sum, question) => sum + question.points, 0);
  if (total > 10) return { ok: false, error: 'points_must_total_ten' };
  const { error } = await callRpc(supabase, 'replace_assessment_questions', {
    p_assessment_id: assessment.id,
    p_questions: parsed.data.questions.map((question) => ({ ...question, options: question.type === 'open' ? null : question.options, feedback: question.feedback || null })),
  });
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${assessment.session_id}`);
  return { ok: true, data: null };
}

export async function closeAssessmentAction(input: unknown): Promise<ActionResult> {
  const parsed = closeAssessmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: assessment } = await supabase.from('assessments').select('id,session_id').eq('id', parsed.data.assessmentId).maybeSingle();
  if (!assessment) return { ok: false, error: 'permission_denied' };
  const { data: session } = await supabase.from('sessions').select('id').eq('id', assessment.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  const { error } = await callRpc(supabase, 'close_session_assessment', { p_assessment_id: assessment.id });
  if (error) return { ok: false, error: error.code === '55000' ? 'test_not_ready' : 'save_failed' };
  revalidatePath(`/teacher/sessions/${assessment.session_id}`);
  return { ok: true, data: null };
}

export async function submitAssessmentAttemptAction(input: unknown): Promise<ActionResult<{ submissionId: string; status: string; submittedAt: string }>> {
  const parsed = submitAssessmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('student'); const supabase = await createClient();
  const { data, error } = await callRpc(supabase, 'submit_assessment_attempt', {
    p_assessment_id: parsed.data.assessmentId, p_client_request_id: parsed.data.clientRequestId, p_answers: parsed.data.answers,
  });
  if (error || !data || typeof data !== 'object') return { ok: false, error: error?.code === '42501' ? 'not_available' : 'save_failed' };
  const result = data as { submission_id: string; status: string; submitted_at: string };
  return { ok: true, data: { submissionId: result.submission_id, status: result.status, submittedAt: result.submitted_at } };
}

export async function recordManualAssessmentResultAction(input: unknown): Promise<ActionResult<{ submissionId: string }>> {
  const parsed = manualResultSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: assessment } = await supabase.from('assessments').select('id,session_id').eq('id', parsed.data.assessmentId).maybeSingle();
  if (!assessment) return { ok: false, error: 'permission_denied' };
  const { data: session } = await supabase.from('sessions').select('id').eq('id', assessment.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  const { data, error } = await callRpc(supabase, 'record_paper_assessment_result', {
    p_assessment_id: parsed.data.assessmentId, p_student_id: parsed.data.studentId,
    p_client_request_id: parsed.data.clientRequestId, p_score: parsed.data.score, p_source: parsed.data.source,
  });
  if (error || !data || typeof data !== 'object') return { ok: false, error: error?.code === '23514' ? 'not_available' : 'save_failed' };
  revalidatePath(`/teacher/sessions/${assessment.session_id}`);
  return { ok: true, data: { submissionId: String((data as { submission_id: string }).submission_id) } };
}

export async function gradeAssessmentSubmissionAction(input: unknown): Promise<ActionResult> {
  const parsed = gradeSubmissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: submission } = await supabase.from('submissions').select('id,session_id').eq('id', parsed.data.submissionId).maybeSingle();
  if (!submission) return { ok: false, error: 'not_available' };
  const { data: session } = await supabase.from('sessions').select('id').eq('id', submission.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  const { error } = await callRpc(supabase, 'grade_assessment_submission', { p_submission_id: submission.id, p_score: parsed.data.score });
  if (error) return { ok: false, error: error.code === '55000' ? 'not_available' : 'save_failed' };
  revalidatePath(`/teacher/sessions/${submission.session_id}`);
  return { ok: true, data: null };
}

export async function saveIndividualTaskAction(input: unknown): Promise<ActionResult> {
  const parsed = individualTaskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', parsed.data.sessionId).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const { error } = await callRpc(supabase, 'save_individual_task', {
    p_session_id: session.id, p_title: parsed.data.title, p_instructions: parsed.data.instructions, p_required_parts: parsed.data.requiredParts,
  });
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: null };
}

export async function saveIndividualTaskCompletionAction(input: unknown): Promise<ActionResult<{ saved: number }>> {
  const parsed = taskCompletionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', parsed.data.sessionId).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (session.approved_at || session.status === 'finished') return { ok: false, error: 'session_locked' };
  const { data: timer } = await supabase.from('session_state').select('phase').eq('session_id', session.id).maybeSingle();
  if (session.status !== 'running' || timer?.phase !== 'exit') return { ok: false, error: 'not_available' };
  const studentIds = parsed.data.records.map((record) => record.studentId);
  if (new Set(studentIds).size !== studentIds.length) return { ok: false, error: 'invalid_input' };
  const { data: attendance, error: attendanceError } = await supabase.from('attendance').select('student_id,status').eq('session_id', session.id).eq('status', 'present').in('student_id', studentIds);
  if (attendanceError || (attendance?.length ?? 0) !== studentIds.length) return { ok: false, error: 'not_available' };
  if (parsed.data.records.length) {
    const { error } = await supabase.from('individual_task_completion').upsert(parsed.data.records.map((record) => ({
      session_id: session.id, student_id: record.studentId, completed: record.completed, on_time: record.onTime, recorded_by: user.id,
    })), { onConflict: 'session_id,student_id' });
    if (error) return { ok: false, error: 'save_failed' };
  }
  revalidatePath(`/teacher/sessions/${session.id}`);
  return { ok: true, data: { saved: parsed.data.records.length } };
}
