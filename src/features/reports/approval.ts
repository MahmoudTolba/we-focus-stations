import { z } from 'zod';

export const approvalDecisionSchema = z.object({
  sessionId: z.uuid(),
  decision: z.enum(['approved', 'rejected']),
  note: z.string().trim().max(1000).nullable().default(null),
});

export const scoreCorrectionSchema = z.object({
  assessmentId: z.uuid(),
  studentId: z.uuid(),
  score: z.coerce.number().min(0).max(10),
  reason: z.string().trim().min(3).max(1000),
});

export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;
export type ScoreCorrectionInput = z.infer<typeof scoreCorrectionSchema>;

// FR-29 rules: after approval, normal editing is locked; only an assigned
// supervisor may correct a score, with a recorded reason (audit trigger
// requires it and appends old/new to audit_log).
export function canEditResultsNormally(approved: boolean): boolean {
  return !approved;
}

export function validateScoreCorrection(input: { score: number; reason: string }): { ok: true } | { ok: false; error: 'invalid_score' | 'reason_required' } {
  if (Number.isNaN(input.score) || input.score < 0 || input.score > 10) return { ok: false, error: 'invalid_score' };
  if (input.reason.trim().length < 3) return { ok: false, error: 'reason_required' };
  return { ok: true };
}

// Mirrors the audit_log row the approved-result trigger appends (table
// 'scores', old/new JSON, actor, reason) when correct_approved_score runs.
export function buildScoreAuditEntry(input: {
  sessionId: string;
  scoreId: string;
  studentId: string;
  oldScore: number | null;
  newScore: number;
  reason: string;
  actorId: string;
}) {
  return {
    table_name: 'scores',
    row_id: input.scoreId,
    session_id: input.sessionId,
    old: input.oldScore == null ? null : { student_id: input.studentId, score: input.oldScore },
    new: { student_id: input.studentId, score: input.newScore },
    reason: input.reason.trim(),
    actor: input.actorId,
  };
}
