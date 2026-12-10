import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

export type ActivityRecord = Database['public']['Tables']['activities']['Row'] & {
  materials: string; steps: string; safety_rules: string;
  questions: Database['public']['Tables']['questions']['Row'][];
  files: { id: string; content_type: string; signed_url: string }[];
};
export type ActivityAttempt = { id: string; activity_id: string; student_id: string; student_code: string; display_name: string; answers: Record<string, string>; feedback: unknown; auto_score: number; score: number | null; status: string; submitted_at: string };
export type ParticipationRecord = { id: string; activity_id: string; student_id: string; student_code: string; display_name: string; participated: boolean; notes: string };

type Rpc = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;
async function jsonRpc<T>(name: string, sessionId: string): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await (supabase.rpc as unknown as Rpc)(name, { p_session_id: sessionId });
  if (error) return [] as T;
  return (data ?? []) as T;
}

export async function getSessionActivityWorkspace(sessionId: string) {
  const supabase = await createClient();
  const { data: rawActivities } = await supabase.from('activities').select('*').eq('session_id', sessionId).order('station');
  const activities = (rawActivities ?? []) as unknown as Omit<ActivityRecord, 'questions' | 'files'>[];
  const [{ data: questions }, { data: files }, attempts, participation] = await Promise.all([
    activities.length ? supabase.from('questions').select('*').in('activity_id', activities.map((activity) => activity.id)).order('display_order') : Promise.resolve({ data: [] }),
    activities.length ? supabase.from('activity_files').select('id,activity_id,storage_path,content_type').in('activity_id', activities.map((activity) => activity.id)) : Promise.resolve({ data: [] }),
    jsonRpc<ActivityAttempt[]>('get_teacher_activity_attempts', sessionId),
    jsonRpc<ParticipationRecord[]>('get_teacher_activity_participation', sessionId),
  ]);
  const signedFiles = await Promise.all((files ?? []).map(async (file) => {
    const { data } = await supabase.storage.from('activity-files').createSignedUrl(file.storage_path, 600);
    return { ...file, signed_url: data?.signedUrl ?? '' };
  }));
  return {
    activities: activities.map((activity) => ({
      ...activity,
      questions: (questions ?? []).filter((question) => question.activity_id === activity.id),
      files: signedFiles.filter((file) => file.activity_id === activity.id).map(({ id, content_type, signed_url }) => ({ id, content_type, signed_url })),
    })),
    attempts,
    participation,
  };
}

export async function getCurrentStudentActivityContent(sessionId: string) {
  const supabase = await createClient();
  const { data: state } = await supabase.from('session_state').select('phase,active_assessment_id').eq('session_id', sessionId).maybeSingle();
  if (!state) return { kind: 'waiting' as const };
  if (state.phase === 'station') {
    const { data: activities } = await supabase.from('activities').select('*').eq('session_id', sessionId).limit(1);
    const activity = activities?.[0] as unknown as Omit<ActivityRecord, 'questions' | 'files'> | undefined;
    if (!activity) return { kind: 'empty' as const };
    if (activity.station === 'movement') return { kind: 'movement' as const };
    const [{ data: questionRows }, { data: fileRows }] = await Promise.all([
      supabase.rpc('get_current_student_questions', { p_session_id: sessionId }),
      supabase.from('activity_files').select('id,storage_path,content_type').eq('activity_id', activity.id),
    ]);
    const files = await Promise.all((fileRows ?? []).map(async (file) => {
      const { data } = await supabase.storage.from('activity-files').createSignedUrl(file.storage_path, 600);
      return { id: file.id, contentType: file.content_type, signedUrl: data?.signedUrl ?? '' };
    }));
    return { kind: 'activity' as const, activity, questions: questionRows ?? [], files };
  }
  if (state.phase === 'assessment' && state.active_assessment_id) {
    const [{ data: assessment }, { data: questions }] = await Promise.all([
      supabase.from('assessments').select('id,kind,total_points,is_closed').eq('id', state.active_assessment_id).maybeSingle(),
      supabase.rpc('get_current_student_questions', { p_session_id: sessionId }),
    ]);
    return assessment ? { kind: 'assessment' as const, assessment, questions: questions ?? [] } : { kind: 'empty' as const };
  }
  if (state.phase === 'exit') {
    const { data } = await (supabase.rpc as unknown as (name: 'get_student_individual_task', args: { p_session_id: string }) => Promise<{ data: unknown; error: { code: string } | null }>)('get_student_individual_task', { p_session_id: sessionId });
    return data && typeof data === 'object' ? { kind: 'individual_task' as const, task: data as { title: string; instructions: string; required_parts: string } } : { kind: 'empty' as const };
  }
  return { kind: 'empty' as const };
}
