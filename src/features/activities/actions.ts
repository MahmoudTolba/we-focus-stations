'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { activityAnswersSchema, activityFileSchema, activityQuestionsSchema, activitySchema, activitySubmissionGradeSchema, participationSchema } from './schemas';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'upload_failed' | 'file_not_allowed' | 'questions_exist' | 'not_available' };
type Rpc = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;

function callRpc(supabase: Awaited<ReturnType<typeof createClient>>, name: string, args: Record<string, unknown>) {
  return (supabase.rpc as unknown as Rpc)(name, args);
}

async function checkTeacherSession(sessionId: string, teacherId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from('sessions').select('id,status,approved_at').eq('id', sessionId).eq('teacher_id', teacherId).maybeSingle();
  if (error || !data) return { supabase, error: 'permission_denied' as const };
  if (!['draft', 'ready'].includes(data.status) || data.approved_at) return { supabase, error: 'session_locked' as const };
  return { supabase, error: null };
}

export async function saveActivityAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = activitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher');
  const { supabase, error: checkError } = await checkTeacherSession(parsed.data.sessionId, user.id);
  if (checkError) return { ok: false, error: checkError };
  const { data, error } = await callRpc(supabase, 'save_activity_content', {
    p_session_id: parsed.data.sessionId, p_station: parsed.data.station, p_title: parsed.data.title,
    p_instructions: parsed.data.instructions, p_duration_min: parsed.data.durationMin,
    p_materials: parsed.data.materials, p_steps: parsed.data.steps, p_safety_rules: parsed.data.safetyRules,
    p_external_url: parsed.data.externalUrl, p_kahoot_url: parsed.data.kahootUrl,
  });
  if (error) return { ok: false, error: error.code === '42501' ? 'session_locked' : 'save_failed' };
  revalidatePath(`/teacher/sessions/${parsed.data.sessionId}`);
  return { ok: true, data: { id: String(data) } };
}

export async function saveActivityQuestionsAction(input: unknown): Promise<ActionResult> {
  const parsed = activityQuestionsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: activity } = await supabase.from('activities').select('id,session_id').eq('id', parsed.data.activityId).maybeSingle();
  if (!activity) return { ok: false, error: 'permission_denied' };
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', activity.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const { error } = await callRpc(supabase, 'replace_activity_questions', {
    p_activity_id: parsed.data.activityId,
    p_questions: parsed.data.questions.map((question) => ({ ...question, options: question.type === 'open' ? null : question.options, feedback: question.feedback || null })),
  });
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${activity.session_id}`);
  return { ok: true, data: null };
}

const particleQuestions = [
  { type: 'true_false', body: 'تكون جسيمات المادة الصلبة متقاربة وتهتز في مواضعها.', options: ['true', 'false'], correct_answer: 'true', feedback: 'الجسيمات متقاربة وتهتز حول مواضع ثابتة.', points: 2 },
  { type: 'mcq', body: 'أي وصف يناسب جسيمات السائل؟', options: ['متقاربة وتتحرك بجوار بعضها', 'متباعدة جدا ولا تتحرك', 'ثابتة تماما'], correct_answer: 'متقاربة وتتحرك بجوار بعضها', feedback: 'جسيمات السائل متقاربة ويمكنها الانزلاق.', points: 2 },
  { type: 'true_false', body: 'تتحرك جسيمات الغاز بحرية وتكون متباعدة.', options: ['true', 'false'], correct_answer: 'true', feedback: 'جسيمات الغاز متباعدة وتتحرك بحرية.', points: 2 },
  { type: 'mcq', body: 'أي حالة من حالات المادة لها شكل ثابت؟', options: ['الصلبة', 'السائلة', 'الغازية'], correct_answer: 'الصلبة', feedback: 'تحتفظ المادة الصلبة بشكلها.', points: 2 },
  { type: 'mcq', body: 'ماذا يحدث عادة لحركة الجسيمات عند تسخين المادة؟', options: ['تزداد سرعتها', 'تتوقف', 'تختفي'], correct_answer: 'تزداد سرعتها', feedback: 'تكتسب الجسيمات طاقة وتتحرك بسرعة أكبر.', points: 2 },
] as const;

export async function seedParticleQuestionsAction(input: unknown): Promise<ActionResult<{ count: number }>> {
  const parsed = z.object({ activityId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: activity } = await supabase.from('activities').select('id,session_id,station').eq('id', parsed.data.activityId).maybeSingle();
  if (!activity || activity.station !== 'digital') return { ok: false, error: 'not_available' };
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', activity.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const { data: current } = await supabase.from('questions').select('id').eq('activity_id', activity.id);
  if (current?.length) return { ok: false, error: 'questions_exist' };
  const { error } = await callRpc(supabase, 'replace_activity_questions', { p_activity_id: activity.id, p_questions: particleQuestions });
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${activity.session_id}`);
  return { ok: true, data: { count: particleQuestions.length } };
}

function fileSignatureMatches(type: string, bytes: Uint8Array) {
  if (type === 'application/pdf') return new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-';
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  if (type === 'image/webp') return new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP';
  return false;
}

export async function uploadActivityFileAction(input: unknown): Promise<ActionResult<{ id: string; signedUrl: string }>> {
  if (!input || typeof input !== 'object' || !('file' in input) || !(input.file instanceof File)) return { ok: false, error: 'invalid_input' };
  const parsed = activityFileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const file = input.file;
  if (file.size < 1 || file.size > 10 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return { ok: false, error: 'file_not_allowed' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!fileSignatureMatches(file.type, bytes)) return { ok: false, error: 'file_not_allowed' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: activity } = await supabase.from('activities').select('id,session_id').eq('id', parsed.data.activityId).maybeSingle();
  if (!activity) return { ok: false, error: 'permission_denied' };
  const { data: session } = await supabase.from('sessions').select('id,status,approved_at').eq('id', activity.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const extension = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
  const path = `${activity.session_id}/${activity.id}/${crypto.randomUUID()}.${extension}`;
  const { data: metadata, error: metadataError } = await supabase.from('activity_files').insert({
    session_id: activity.session_id, activity_id: activity.id, storage_path: path, content_type: file.type, uploaded_by: user.id,
  }).select('id').single();
  if (metadataError || !metadata) return { ok: false, error: 'upload_failed' };
  const { error: uploadError } = await supabase.storage.from('activity-files').upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    await supabase.from('activity_files').delete().eq('id', metadata.id);
    return { ok: false, error: 'upload_failed' };
  }
  const { data: signed, error: signError } = await supabase.storage.from('activity-files').createSignedUrl(path, 600);
  if (signError || !signed) return { ok: false, error: 'upload_failed' };
  revalidatePath(`/teacher/sessions/${activity.session_id}`);
  return { ok: true, data: { id: metadata.id, signedUrl: signed.signedUrl } };
}

export async function removeActivityFileAction(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ fileId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher'); const supabase = await createClient();
  const { data: file } = await supabase.from('activity_files').select('id,session_id,storage_path').eq('id', parsed.data.fileId).maybeSingle();
  if (!file) return { ok: false, error: 'not_available' };
  const { data: session } = await supabase.from('sessions').select('id,teacher_id,status,approved_at').eq('id', file.session_id).eq('teacher_id', user.id).maybeSingle();
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!['draft', 'ready'].includes(session.status) || session.approved_at) return { ok: false, error: 'session_locked' };
  const { error: storageError } = await supabase.storage.from('activity-files').remove([file.storage_path]);
  if (storageError) return { ok: false, error: 'upload_failed' };
  const { error } = await supabase.from('activity_files').delete().eq('id', file.id);
  if (error) return { ok: false, error: 'save_failed' };
  revalidatePath(`/teacher/sessions/${file.session_id}`);
  return { ok: true, data: null };
}

export async function saveMovementParticipationAction(input: unknown): Promise<ActionResult> {
  const parsed = participationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('teacher', 'observer'); const supabase = await createClient();
  const { error } = await callRpc(supabase, 'record_activity_participation', {
    p_activity_id: parsed.data.activityId, p_student_id: parsed.data.studentId,
    p_participated: parsed.data.participated, p_notes: parsed.data.notes,
  });
  if (error) return { ok: false, error: error.code === '42501' ? 'permission_denied' : 'save_failed' };
  return { ok: true, data: null };
}

export async function submitActivityAnswersAction(input: unknown): Promise<ActionResult<{ submissionId: string; score: number | null; status: string; feedback: unknown }>> {
  const parsed = activityAnswersSchema.safeParse(input);
  if (!parsed.success || parsed.data.assessmentId) return { ok: false, error: 'invalid_input' };
  await requireRole('student'); const supabase = await createClient();
  const { data, error } = await callRpc(supabase, 'submit_activity_answers', {
    p_activity_id: parsed.data.activityId, p_client_request_id: parsed.data.clientRequestId, p_answers: parsed.data.answers,
  });
  if (error || !data || typeof data !== 'object') return { ok: false, error: error?.code === '42501' ? 'not_available' : 'save_failed' };
  const result = data as { submission_id: string; score: number | null; status: string; feedback: unknown };
  return { ok: true, data: { submissionId: result.submission_id, score: result.score, status: result.status, feedback: result.feedback } };
}

export async function gradeActivitySubmissionAction(input: unknown): Promise<ActionResult> {
  const parsed = activitySubmissionGradeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  await requireRole('teacher'); const supabase = await createClient();
  const { data: sessionId, error } = await callRpc(supabase, 'grade_activity_submission', { p_submission_id: parsed.data.submissionId, p_score: parsed.data.score });
  if (error) return { ok: false, error: error.code === '42501' ? 'permission_denied' : 'save_failed' };
  if (typeof sessionId === 'string') revalidatePath(`/teacher/sessions/${sessionId}`);
  else revalidatePath('/teacher/sessions');
  return { ok: true, data: null };
}
