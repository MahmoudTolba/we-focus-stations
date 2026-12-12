// Pure join-throttling and profile-linking policy (Task K).
// Kept free of server-only imports so Vitest can exercise it directly;
// rate-limit.ts (server) wires it to the database.
//
// Defaults (documented): a 15-minute window; at most 60 failed attempts per
// IP (generous, because a whole class may sit behind one school NAT), 8 per
// student code within a session, and 100 per join code to slow code guessing.
// Successful joins are never counted and clear the per-student counter.

export const JOIN_THROTTLE_LIMITS = {
  windowMinutes: 15,
  ipFailures: 60,
  studentFailures: 8,
  joinCodeFailures: 100,
} as const;

export type JoinThrottleBucket = 'ip' | 'student' | 'joinCode';

export type JoinThrottleInput = {
  /** ISO timestamps of recent failures per bucket. */
  failures: { ip: string[]; student: string[]; joinCode: string[] };
  now: Date;
};

export type JoinThrottleDecision = {
  allowed: boolean;
  retryAfterSeconds: number;
  limitedBy: JoinThrottleBucket | null;
};

function inWindow(timestamps: string[], now: Date, windowMs: number): number[] {
  const from = now.getTime() - windowMs;
  const result: number[] = [];
  for (const value of timestamps) {
    const time = Date.parse(value);
    if (!Number.isFinite(time)) continue;
    // Future timestamps (clock skew) count as "now" rather than being ignored.
    result.push(Math.min(time, now.getTime()) < from ? Number.NaN : Math.min(time, now.getTime()));
  }
  return result.filter((time) => time >= from).sort((a, b) => a - b);
}

function retryAtFor(sorted: number[], limit: number, windowMs: number): number {
  // Count must drop below the limit: the (count-limit+1)-th oldest failure
  // leaving the window is what unblocks further attempts.
  const index = sorted.length - limit;
  return sorted[Math.max(0, index)] + windowMs;
}

export function evaluateJoinThrottle(
  input: JoinThrottleInput,
  limits: typeof JOIN_THROTTLE_LIMITS = JOIN_THROTTLE_LIMITS,
): JoinThrottleDecision {
  const windowMs = limits.windowMinutes * 60_000;
  const buckets: { key: JoinThrottleBucket; times: number[]; limit: number }[] = [
    { key: 'ip', times: inWindow(input.failures.ip, input.now, windowMs), limit: limits.ipFailures },
    { key: 'student', times: inWindow(input.failures.student, input.now, windowMs), limit: limits.studentFailures },
    { key: 'joinCode', times: inWindow(input.failures.joinCode, input.now, windowMs), limit: limits.joinCodeFailures },
  ];
  let decision: JoinThrottleDecision = { allowed: true, retryAfterSeconds: 0, limitedBy: null };
  for (const bucket of buckets) {
    if (bucket.times.length < bucket.limit) continue;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((retryAtFor(bucket.times, bucket.limit, windowMs) - input.now.getTime()) / 1000),
    );
    if (!decision.allowed && decision.retryAfterSeconds >= retryAfterSeconds) continue;
    decision = { allowed: false, retryAfterSeconds, limitedBy: bucket.key };
  }
  return decision;
}

/**
 * How the caller's profile should be linked to the target student.
 * The database RPC re-enforces the same rules atomically; the action uses
 * this plan for its early `already_joined` check.
 */
export type ProfileLinkPlan = 'link' | 'relink' | 'already-linked' | 'conflict';

export function planProfileLink(input: {
  currentUserId: string;
  currentLinkedStudentId: string | null;
  targetStudentId: string;
  /** Profile currently linked to the target student, if any. */
  existingProfileIdForTarget: string | null;
}): ProfileLinkPlan {
  if (input.currentLinkedStudentId === input.targetStudentId) return 'already-linked';
  if (input.currentLinkedStudentId !== null) return 'conflict';
  if (
    input.existingProfileIdForTarget !== null
    && input.existingProfileIdForTarget !== input.currentUserId
  ) {
    return 'relink';
  }
  return 'link';
}

/** Truncates a user-agent string for the (non-personal) join-event log. */
export function summarizeUserAgent(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 120);
}
