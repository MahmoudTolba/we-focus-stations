// Paired-cohort helper for FR-22: students measured in BOTH sessions.
// Each map holds one entry per measured student (value unused); students
// missing either measurement are excluded from the paired comparison.
export function pairedStudentIds(pre: ReadonlyMap<string, unknown>, post: ReadonlyMap<string, unknown>): string[] {
  const paired: string[] = [];
  for (const id of pre.keys()) {
    if (post.has(id)) paired.push(id);
  }
  return paired;
}

export function toStudentMap<T>(entries: Iterable<readonly [string, T]>): Map<string, T> {
  return new Map(entries);
}
