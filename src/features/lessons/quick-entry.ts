export type QuickEntryRow = {
  sessionId: string;
  assessmentId: string | null;
  studentId: string;
  attendance: 'present' | 'absent' | null;
  completed: boolean | null;
  onTime: boolean | null;
  score: number | null;
};

export type QuickEntryErrorCode = 'invalid_score' | 'absent_with_completion_or_score' | 'on_time_without_completion' | 'score_without_assessment';

// Shared by the Zod schema, the Server Action, and the grid UI (FR-18).
// A missing test score stays null — it is never converted to zero.
export function validateQuickEntryRow(row: QuickEntryRow): QuickEntryErrorCode | null {
  if (row.score != null && (Number.isNaN(row.score) || row.score < 0 || row.score > 10)) return 'invalid_score';
  if (row.attendance === 'absent' && (row.completed !== null || row.score !== null)) return 'absent_with_completion_or_score';
  if (row.onTime === true && row.completed !== true) return 'on_time_without_completion';
  if (row.score != null && !row.assessmentId) return 'score_without_assessment';
  return null;
}

function cyrb53(input: string, seed: number): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let index = 0; index < input.length; index += 1) {
    const chr = input.charCodeAt(index);
    h1 = Math.imul(h1 ^ chr, 2654435761);
    h2 = Math.imul(h2 ^ chr, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0) * 4294967296 + (h1 >>> 0);
}

function hex32(input: string): string {
  const hex = (value: number, length: number) => value.toString(16).padStart(length, '0').slice(-length);
  const a = cyrb53(input, 1);
  const b = cyrb53(input, 2);
  return `${hex(Math.floor(a / 4294967296), 8)}${hex(a % 4294967296, 8)}${hex(Math.floor(b / 4294967296), 8)}${hex(b % 4294967296, 8)}`;
}

// Deterministic idempotency key: re-saving the identical row reuses the same
// client_request_id (the server returns the existing attempt), while any
// changed value produces a new key and updates the single scores row.
export function quickEntryRequestId(assessmentId: string, studentId: string, score: number): string {
  const hex = hex32(`${assessmentId}:${studentId}:${score}`);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}
