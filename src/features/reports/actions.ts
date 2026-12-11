'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { approvalDecisionSchema, buildScoreAuditEntry, scoreCorrectionSchema, validateScoreCorrection } from './approval';

type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: 'invalid_input' | 'permission_denied' | 'session_locked' | 'save_failed' | 'not_finished' | 'reason_required' | 'invalid_score' | 'absent_student' | 'not_available' };
type Supabase = Awaited<ReturnType<typeof createClient>>;

async function loadSupervisorSession(supabase: Supabase, user: { id: string; role: string }, sessionId: string) {
  const { data: session } = await supabase.from('sessions')
    .select('id,class_id,approved_at,status').eq('id', sessionId).maybeSingle();
  if (!session) return null;
  if (user.role === 'admin') return session;
  const { data: assignment } = await supabase.from('class_assignments')
    .select('profile_id').eq('profile_id', user.id).eq('class_id', session.class_id).eq('role', 'supervisor').maybeSingle();
  return assignment ? session : null;
}

export async function approveSessionAction(input: unknown): Promise<ActionResult<{ decision: string }>> {
  const parsed = approvalDecisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const user = await requireRole('supervisor', 'admin');
  const supabase = await createClient();
  const session = await loadSupervisorSession(supabase, user, parsed.data.sessionId);
  if (!session) return { ok: false, error: 'permission_denied' };
  if (session.approved_at) return { ok: false, error: 'session_locked' };
  if (parsed.data.decision === 'approved' && session.status !== 'finished') return { ok: false, error: 'not_finished' };
  const { error } = await supabase.from('approvals').insert({
    session_id: session.id,
    reviewer_id: user.id,
    decision: parsed.data.decision,
    note: parsed.data.note,
  });
  if (error) {
    return { ok: false, error: error.code === '23514' ? 'not_finished' : error.code === '42501' ? 'permission_denied' : 'save_failed' };
  }
  revalidatePath(`/supervisor/reports/${session.id}`);
  revalidatePath(`/teacher/sessions/${session.id}`);
  revalidatePath(`/teacher/sessions/${session.id}/report`);
  revalidatePath('/supervisor');
  return { ok: true, data: { decision: parsed.data.decision } };
}

export async function correctScoreAction(input: unknown): Promise<ActionResult<{ audit: ReturnType<typeof buildScoreAuditEntry> }>> {
  const parsed = scoreCorrectionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const validation = validateScoreCorrection(parsed.data);
  if (!validation.ok) return { ok: false, error: validation.error };
  const user = await requireRole('supervisor', 'admin');
  const supabase = await createClient();
  const { data: assessment } = await supabase.from('assessments').select('id,session_id').eq('id', parsed.data.assessmentId).maybeSingle();
  if (!assessment) return { ok: false, error: 'not_available' };
  const session = await loadSupervisorSession(supabase, user, assessment.session_id);
  if (!session) return { ok: false, error: 'permission_denied' };
  if (!session.approved_at) return { ok: false, error: 'not_available' };

  const callRpc = supabase.rpc.bind(supabase) as unknown as (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;
  const { data, error } = await callRpc('correct_approved_score', {
    p_assessment_id: parsed.data.assessmentId,
    p_student_id: parsed.data.studentId,
    p_score: parsed.data.score,
    p_reason: parsed.data.reason.trim(),
  });
  if (error || !data || typeof data !== 'object') {
    return {
      ok: false,
      error: error?.code === '23514' ? 'absent_student' : error?.code === '42501' ? 'permission_denied' : error?.code === '55000' ? 'not_available' : 'save_failed',
    };
  }
  const result = data as { score_id: string; session_id: string; old_score: number | null; new_score: number };
  const audit = buildScoreAuditEntry({
    sessionId: result.session_id,
    scoreId: result.score_id,
    studentId: parsed.data.studentId,
    oldScore: result.old_score,
    newScore: result.new_score,
    reason: parsed.data.reason,
    actorId: user.id,
  });
  revalidatePath(`/supervisor/reports/${session.id}`);
  revalidatePath(`/teacher/sessions/${session.id}/report`);
  return { ok: true, data: { audit } };
}
