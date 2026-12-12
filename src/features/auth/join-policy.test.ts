import { describe, expect, it } from 'vitest';
import {
  JOIN_THROTTLE_LIMITS,
  evaluateJoinThrottle,
  planProfileLink,
  summarizeUserAgent,
} from './join-policy';

const NOW = new Date('2026-12-12T10:00:00.000Z');
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();
const failures = (count: number, spacingMinutes = 1) =>
  Array.from({ length: count }, (_, i) => minutesAgo((i + 1) * spacingMinutes));

describe('evaluateJoinThrottle', () => {
  it('allows attempts with no failures (successful joins are never counted)', () => {
    const decision = evaluateJoinThrottle({ failures: { ip: [], student: [], joinCode: [] }, now: NOW });
    expect(decision).toEqual({ allowed: true, retryAfterSeconds: 0, limitedBy: null });
  });

  it('allows attempts below every limit', () => {
    const decision = evaluateJoinThrottle({
      failures: {
        ip: failures(JOIN_THROTTLE_LIMITS.ipFailures - 1),
        student: failures(JOIN_THROTTLE_LIMITS.studentFailures - 1),
        joinCode: failures(JOIN_THROTTLE_LIMITS.joinCodeFailures - 1),
      },
      now: NOW,
    });
    expect(decision.allowed).toBe(true);
  });

  it('blocks at the per-student limit and reports retry-after from the oldest in-window failure', () => {
    // 8 failures, oldest 8 minutes ago (spacing 1m: ages 1..8). The oldest
    // leaves the 15-minute window in 7 minutes.
    const decision = evaluateJoinThrottle({
      failures: { ip: [], student: failures(8), joinCode: [] },
      now: NOW,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.limitedBy).toBe('student');
    expect(decision.retryAfterSeconds).toBe(7 * 60);
  });

  it('blocks at the generous per-IP limit only (classroom NAT case)', () => {
    const decision = evaluateJoinThrottle({
      failures: { ip: failures(JOIN_THROTTLE_LIMITS.ipFailures, 0.1), student: [], joinCode: [] },
      now: NOW,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.limitedBy).toBe('ip');
    expect(decision.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('blocks at the per-join-code guessing limit', () => {
    const decision = evaluateJoinThrottle({
      failures: { ip: [], student: [], joinCode: failures(JOIN_THROTTLE_LIMITS.joinCodeFailures, 0.1) },
      now: NOW,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.limitedBy).toBe('joinCode');
  });

  it('ignores failures older than the window (window expiry unblocks)', () => {
    const decision = evaluateJoinThrottle({
      failures: { ip: [], student: failures(8, 3), joinCode: [] }, // ages 3..24 min; only 5 in window
      now: NOW,
    });
    expect(decision.allowed).toBe(true);
  });

  it('needs several failures to expire when the count is above the limit', () => {
    // 10 failures aged 1..10 minutes, limit 8: three must expire before the
    // count drops below the limit; the third oldest (8 minutes ago) leaves
    // the window in 7 minutes.
    const decision = evaluateJoinThrottle({
      failures: { ip: [], student: failures(10), joinCode: [] },
      now: NOW,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.retryAfterSeconds).toBe(7 * 60);
  });

  it('reports the longest retry-after across blocked buckets', () => {
    const decision = evaluateJoinThrottle({
      failures: {
        ip: failures(JOIN_THROTTLE_LIMITS.ipFailures, 0.1),
        student: failures(8),
        joinCode: [],
      },
      now: NOW,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.retryAfterSeconds).toBeGreaterThan(7 * 60);
  });

  it('ignores unparsable timestamps instead of crashing', () => {
    const decision = evaluateJoinThrottle({
      failures: { ip: ['not-a-date'], student: [], joinCode: [] },
      now: NOW,
    });
    expect(decision.allowed).toBe(true);
  });
});

describe('planProfileLink', () => {
  const base = { currentUserId: 'user-new', targetStudentId: 'student-1' };

  it('links a fresh identity', () => {
    expect(planProfileLink({ ...base, currentLinkedStudentId: null, existingProfileIdForTarget: null }))
      .toBe('link');
  });

  it('relinks when another identity holds the student (rejoin from a new device)', () => {
    expect(planProfileLink({ ...base, currentLinkedStudentId: null, existingProfileIdForTarget: 'user-old' }))
      .toBe('relink');
  });

  it('is already-linked when this device is linked to the same student', () => {
    expect(planProfileLink({ ...base, currentLinkedStudentId: 'student-1', existingProfileIdForTarget: 'user-new' }))
      .toBe('already-linked');
  });

  it('conflicts when this device is linked to a different student', () => {
    expect(planProfileLink({ ...base, currentLinkedStudentId: 'student-2', existingProfileIdForTarget: null }))
      .toBe('conflict');
  });
});

describe('summarizeUserAgent', () => {
  it('collapses whitespace, truncates, and handles empties', () => {
    expect(summarizeUserAgent('  Mozilla/5.0   (Tablet)  ')).toBe('Mozilla/5.0 (Tablet)');
    expect(summarizeUserAgent('x'.repeat(200))?.length).toBe(120);
    expect(summarizeUserAgent('')).toBeNull();
    expect(summarizeUserAgent(null)).toBeNull();
    expect(summarizeUserAgent(undefined)).toBeNull();
  });
});
