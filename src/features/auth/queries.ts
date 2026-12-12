import { createClient } from '@/lib/supabase/server';
import { JOIN_THROTTLE_LIMITS } from './join-policy';

export type StudentConnectionRow = {
  studentId: string;
  code: string;
  displayName: string;
  linked: boolean;
  lastJoinAt: string | null;
  rejoinCount: number;
  failedAttempts: number;
};

type RosterStudent = { id: string; code: string; display_name: string };

type JoinEventRow = { student_id: string; event_type: string; created_at: string };
type ParticipantRow = { student_id: string; auth_user_id: string | null };
type SessionFailure = { student_code: string; failures: number; last_failed_at: string };

type ConnectionsClient = {
  from(table: 'student_join_events'): {
    select(columns: string): {
      eq(column: string, value: string): {
        order(column: string, options: { ascending: boolean }): {
          limit(count: number): Promise<{ data: JoinEventRow[] | null }>;
        };
      };
    };
  };
  rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: { code?: string } | null }>;
};

/**
 * Per-student connection state for the teacher panel: current link, last
 * join, rejoin count (from student_join_events), and recent failed attempts
 * still inside the throttle window (from the session failure aggregates).
 */
export async function getStudentConnections(
  sessionId: string,
  roster: RosterStudent[],
): Promise<StudentConnectionRow[]> {
  const supabase = await createClient();
  const client = supabase as unknown as ConnectionsClient;
  const [eventsResult, participantsResult, failuresResult] = await Promise.all([
    client
      .from('student_join_events')
      .select('student_id,event_type,created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase.from('session_participants').select('student_id,auth_user_id').eq('session_id', sessionId),
    client.rpc('get_session_join_failures', {
      p_session_id: sessionId,
      p_window_minutes: JOIN_THROTTLE_LIMITS.windowMinutes,
    }),
  ]);

  const events = eventsResult.data ?? [];
  const failures = (Array.isArray(failuresResult.data) ? failuresResult.data : []) as SessionFailure[];
  const failuresByCode = new Map(failures.map((row) => [row.student_code, row.failures]));
  const linkedByStudent = new Map(
    ((participantsResult.data ?? []) as ParticipantRow[]).map((row) => [row.student_id, row.auth_user_id !== null]),
  );

  return roster.map((student) => {
    const own = events.filter((event) => event.student_id === student.id);
    const lastJoin = own.find((event) => event.event_type === 'join' || event.event_type === 'rejoin');
    return {
      studentId: student.id,
      code: student.code,
      displayName: student.display_name,
      linked: linkedByStudent.get(student.id) ?? false,
      lastJoinAt: lastJoin?.created_at ?? null,
      rejoinCount: own.filter((event) => event.event_type === 'rejoin').length,
      failedAttempts: failuresByCode.get(student.code) ?? 0,
    };
  });
}
