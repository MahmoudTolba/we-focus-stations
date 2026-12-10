import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

export type AssessmentRecord = Database['public']['Tables']['assessments']['Row'] & {
  questions: Database['public']['Tables']['questions']['Row'][];
};
export type AssessmentAttempt = {
  id: string; assessment_id: string; student_id: string; student_code: string; display_name: string;
  answers: Record<string, string>; source: Database['public']['Enums']['submission_source'];
  status: Database['public']['Enums']['submission_status']; submitted_at: string; auto_score: number; score: number | null;
};
export type IndividualTask = { title: string; instructions: string; required_parts: string } | null;

type Rpc = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;
async function sessionRpc<T>(name: string, sessionId: string): Promise<T> {
  const supabase = await createClient();
  const { data } = await (supabase.rpc as unknown as Rpc)(name, { p_session_id: sessionId });
  return (data ?? []) as T;
}

export async function getSessionAssessmentWorkspace(sessionId: string) {
  const supabase = await createClient();
  const [{ data: rawAssessments }, attempts, { data: task }, { data: state }] = await Promise.all([
    supabase.from('assessments').select('*').eq('session_id', sessionId).order('created_at'),
    sessionRpc<AssessmentAttempt[]>('get_teacher_assessment_attempts', sessionId),
    (supabase.rpc as unknown as Rpc)('get_teacher_individual_task', { p_session_id: sessionId }),
    supabase.from('session_state').select('phase,active_assessment_id').eq('session_id', sessionId).maybeSingle(),
  ]);
  const assessments = rawAssessments ?? [];
  const { data: questions } = assessments.length
    ? await supabase.from('questions').select('*').in('assessment_id', assessments.map((assessment) => assessment.id)).order('display_order')
    : { data: [] };
  return {
    assessments: assessments.map((assessment) => ({ ...assessment, questions: (questions ?? []).filter((question) => question.assessment_id === assessment.id) })) as AssessmentRecord[],
    attempts,
    task: task && typeof task === 'object' ? task as IndividualTask : null,
    state,
  };
}
