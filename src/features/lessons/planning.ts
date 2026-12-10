export const STATIONS = ['digital', 'movement', 'writing'] as const;
export type StationCode = (typeof STATIONS)[number];
export type GroupName = 'A' | 'B' | 'C';

export function balancedGroups<T>(students: readonly T[]): Record<GroupName, T[]> {
  const groups: Record<GroupName, T[]> = { A: [], B: [], C: [] };
  students.forEach((student, index) => {
    const groupName = (['A', 'B', 'C'] as const)[index % 3]!;
    groups[groupName].push(student);
  });
  return groups;
}

export function latinSquareRotation(group: GroupName): readonly [StationCode, StationCode, StationCode] {
  const byGroup: Record<GroupName, readonly [StationCode, StationCode, StationCode]> = {
    A: ['digital', 'movement', 'writing'],
    B: ['movement', 'writing', 'digital'],
    C: ['writing', 'digital', 'movement'],
  };
  return byGroup[group];
}

export function canTransition(from: 'draft' | 'ready' | 'running' | 'finished', to: 'draft' | 'ready' | 'running' | 'finished'): boolean {
  return (from === 'draft' && to === 'ready') || (from === 'ready' && to === 'running') || (from === 'running' && to === 'finished');
}

