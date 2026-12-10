import { describe, expect, it } from 'vitest';
import { balancedGroups, canTransition, latinSquareRotation } from './planning';

describe('balancedGroups', () => {
  it('splits twenty students into 7/7/6 deterministically', () => {
    const groups = balancedGroups(Array.from({ length: 20 }, (_, index) => index + 1));
    expect([groups.A.length, groups.B.length, groups.C.length]).toEqual([7, 7, 6]);
    expect([...groups.A, ...groups.B, ...groups.C].sort((a,b) => a-b)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
  });
});

describe('Latin-square station rotation', () => {
  it.each([
    ['A', ['digital','movement','writing']],
    ['B', ['movement','writing','digital']],
    ['C', ['writing','digital','movement']],
  ] as const)('assigns group %s each station exactly once', (group, expected) => {
    expect(latinSquareRotation(group)).toEqual(expected);
    expect(new Set(latinSquareRotation(group)).size).toBe(3);
  });
});

describe('session state transitions', () => {
  it.each([['draft','ready'], ['ready','running'], ['running','finished']] as const)('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });
  it.each([['draft','running'], ['ready','draft'], ['finished','running'], ['running','ready']] as const)('blocks %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});
