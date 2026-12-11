import { describe, expect, it } from 'vitest';
import {
  applyTap, flushWithRetry, isCountableObservation, mergeSaved, observationKey, pendingRecords, summarizeObservations,
} from './buffer';

const slotA = '11111111-1111-4111-8111-111111111111';
const slotB = '22222222-2222-4222-8222-222222222222';
const student1 = '33333333-3333-4333-8333-333333333333';
const student2 = '44444444-4444-4444-8444-444444444444';

describe('observation tap buffer (FR-19)', () => {
  it('applies a tap without mutating the previous values', () => {
    const before = { [observationKey(slotA, student1)]: 'on_task' as const };
    const after = applyTap(before, { slotId: slotA, studentId: student2, value: 'off_task' });
    expect(before).toEqual({ [observationKey(slotA, student1)]: 'on_task' });
    expect(after[observationKey(slotA, student2)]).toBe('off_task');
  });

  it('lists only unsynced or changed records as pending', () => {
    const synced = { [observationKey(slotA, student1)]: 'on_task' as const };
    const pending = applyTap(
      applyTap(synced, { slotId: slotA, studentId: student1, value: 'on_task' }),
      { slotId: slotB, studentId: student2, value: 'unavailable' },
    );
    expect(pendingRecords(synced, pending)).toEqual([{ slotId: slotB, studentId: student2, value: 'unavailable' }]);
  });

  it('keeps newer taps buffered when an older save completes', () => {
    const synced = {};
    const pending = { [observationKey(slotA, student1)]: 'off_task' as const };
    const merged = mergeSaved(synced, pending, [{ slotId: slotA, studentId: student1, value: 'on_task' }]);
    expect(merged.synced[observationKey(slotA, student1)]).toBe('on_task');
    expect(merged.pending[observationKey(slotA, student1)]).toBe('off_task');
  });

  it('clears pending entries that match the saved value', () => {
    const record = { slotId: slotA, studentId: student1, value: 'on_task' as const };
    const merged = mergeSaved({}, { [observationKey(slotA, student1)]: 'on_task' }, [record]);
    expect(merged.pending).toEqual({});
    expect(merged.synced[observationKey(slotA, student1)]).toBe('on_task');
  });
});

describe('observation validity (FR-19 / KPI 3)', () => {
  it('treats unavailable as not countable, never as off-task', () => {
    expect(isCountableObservation('unavailable')).toBe(false);
    expect(isCountableObservation('on_task')).toBe(true);
    expect(isCountableObservation('off_task')).toBe(true);
  });

  it('excludes unavailable observations from the valid denominator', () => {
    const summary = summarizeObservations({
      a: 'on_task', b: 'on_task', c: 'off_task', d: 'unavailable', e: 'unavailable',
    });
    expect(summary).toEqual({ onTask: 2, offTask: 1, unavailable: 2, valid: 3, onTaskPercent: 66.67 });
  });

  it('reports no percentage when there are no valid observations', () => {
    expect(summarizeObservations({ a: 'unavailable' }).onTaskPercent).toBeNull();
    expect(summarizeObservations({}).valid).toBe(0);
  });
});

describe('flush retry (NFR-04)', () => {
  it('retries failed saves with backoff until success', async () => {
    const delays: number[] = [];
    let calls = 0;
    const result = await flushWithRetry(async () => {
      calls += 1;
      if (calls < 3) throw new Error('offline');
      return 'saved';
    }, { sleep: async (ms) => { delays.push(ms); } });
    expect(result).toEqual({ ok: true, attempts: 3 });
    expect(delays).toEqual([400, 1200]);
  });

  it('keeps the failure after exhausting attempts so the caller can retry manually', async () => {
    const result = await flushWithRetry(async () => { throw new Error('offline'); }, { attempts: 2, sleep: async () => {} });
    expect(result.ok).toBe(false);
    expect(result.attempts).toBe(2);
  });
});
