import 'server-only';

import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  JOIN_THROTTLE_LIMITS,
  evaluateJoinThrottle,
  type JoinThrottleDecision,
} from './join-policy';

export { JOIN_THROTTLE_LIMITS };

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Hash of the client IP (first forwarded hop); the raw IP is never stored. */
export async function hashRequestIp(): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get('x-real-ip')
    ?? requestHeaders.get('x-vercel-forwarded-for')
    ?? requestHeaders.get('x-forwarded-for');
  const ip = forwarded?.split(',').map((value) => value.trim()).filter(Boolean).at(0) ?? 'unknown';
  return sha256(ip);
}

/** Bucket key for a join code (the code itself is never stored). */
export function joinCodeBucketHash(joinCode: string): string {
  return sha256(`join:${joinCode.trim().toUpperCase()}`);
}

/** Bucket key for one student's failures within one session. */
export function studentBucketHash(sessionKey: string, studentCode: string): string {
  return sha256(`${sessionKey}:${studentCode.trim().toUpperCase()}`);
}

type ThrottleStatus = {
  ip: string[];
  student: string[];
  joinCode: string[];
};

type ThrottleAdminRpc = {
  rpc(
    name: 'join_throttle_status' | 'record_join_failure' | 'clear_student_join_failures',
    args: Record<string, unknown>,
  ): Promise<{ data: unknown; error: { message?: string } | null }>;
};

function adminRpc(): ThrottleAdminRpc {
  return createAdminClient() as unknown as ThrottleAdminRpc;
}

/** Fetches recent failure timestamps and applies the pure policy decision. */
export async function checkJoinThrottle(input: {
  ipHash: string;
  joinCodeHash: string;
  studentHash: string;
}): Promise<JoinThrottleDecision> {
  const since = new Date(Date.now() - JOIN_THROTTLE_LIMITS.windowMinutes * 60_000).toISOString();
  const { data, error } = await adminRpc().rpc('join_throttle_status', {
    p_ip_hash: input.ipHash,
    p_join_code_hash: input.joinCodeHash,
    p_student_hash: input.studentHash,
    p_since: since,
  });
  if (error || !data || typeof data !== 'object') throw new Error('Join throttling is unavailable.');
  const status = data as Partial<ThrottleStatus>;
  return evaluateJoinThrottle({
    failures: {
      ip: Array.isArray(status.ip) ? status.ip : [],
      student: Array.isArray(status.student) ? status.student : [],
      joinCode: Array.isArray(status.joinCode) ? status.joinCode : [],
    },
    now: new Date(),
  });
}

/** Records one failed attempt in all three buckets. Best-effort is NOT ok: callers surface errors. */
export async function recordJoinFailure(input: {
  ipHash: string;
  joinCodeHash: string;
  studentHash: string;
  studentCode: string;
  sessionId: string | null;
}): Promise<void> {
  const { error } = await adminRpc().rpc('record_join_failure', {
    p_ip_hash: input.ipHash,
    p_join_code_hash: input.joinCodeHash,
    p_student_hash: input.studentHash,
    p_student_code: input.studentCode.trim().toUpperCase(),
    p_session_id: input.sessionId,
  });
  if (error) throw new Error('Join throttling is unavailable.');
}

/** Successful join: clears only that student's failure counter. */
export async function clearStudentJoinFailures(studentHash: string): Promise<void> {
  const { error } = await adminRpc().rpc('clear_student_join_failures', {
    p_student_hash: studentHash,
  });
  if (error) throw new Error('Join throttling is unavailable.');
}
