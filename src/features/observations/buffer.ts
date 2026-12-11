import type { ObservationValue } from './schemas';

export type ObservationRecord = { slotId: string; studentId: string; value: ObservationValue };
export type ObservationValues = Record<string, ObservationValue>;

export function observationKey(slotId: string, studentId: string): string {
  return `${slotId}:${studentId}`;
}

export function applyTap(values: ObservationValues, record: ObservationRecord): ObservationValues {
  return { ...values, [observationKey(record.slotId, record.studentId)]: record.value };
}

// Records whose buffered value differs from the last synced snapshot.
export function pendingRecords(synced: ObservationValues, pending: ObservationValues): ObservationRecord[] {
  const records: ObservationRecord[] = [];
  for (const [key, value] of Object.entries(pending)) {
    if (synced[key] === value) continue;
    const separator = key.indexOf(':');
    if (separator < 1) continue;
    records.push({ slotId: key.slice(0, separator), studentId: key.slice(separator + 1), value });
  }
  return records.sort((a, b) => `${a.slotId}:${a.studentId}`.localeCompare(`${b.slotId}:${b.studentId}`));
}

// Merge successfully saved records into the synced snapshot. Pending entries
// recorded while a save was in flight keep their newer buffered value.
export function mergeSaved(synced: ObservationValues, pending: ObservationValues, saved: ObservationRecord[]): { synced: ObservationValues; pending: ObservationValues } {
  const nextSynced = { ...synced };
  const nextPending = { ...pending };
  for (const record of saved) {
    const key = observationKey(record.slotId, record.studentId);
    nextSynced[key] = record.value;
    if (nextPending[key] === record.value) delete nextPending[key];
  }
  return { synced: nextSynced, pending: nextPending };
}

// FR-19/KPI 3: only on-task/off-task observations are valid; "unavailable"
// never counts toward the denominator (and is never a zero).
export function isCountableObservation(value: ObservationValue): boolean {
  return value === 'on_task' || value === 'off_task';
}

export function summarizeObservations(values: ObservationValues) {
  let onTask = 0;
  let offTask = 0;
  let unavailable = 0;
  for (const value of Object.values(values)) {
    if (value === 'on_task') onTask += 1;
    else if (value === 'off_task') offTask += 1;
    else unavailable += 1;
  }
  const valid = onTask + offTask;
  return {
    onTask, offTask, unavailable, valid,
    onTaskPercent: valid === 0 ? null : Math.round((onTask / valid) * 10000) / 100,
  };
}

type FlushOptions = { attempts?: number; delaysMs?: number[]; sleep?: (ms: number) => Promise<void> };

const defaultSleep = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });

// Runs `save` until it succeeds or attempts are exhausted (NFR-04 retry).
export async function flushWithRetry<T>(save: () => Promise<T>, options: FlushOptions = {}): Promise<{ ok: true; attempts: number } | { ok: false; attempts: number; error: unknown }> {
  const attempts = Math.max(1, options.attempts ?? 3);
  const delays = options.delaysMs ?? [400, 1200];
  const sleep = options.sleep ?? defaultSleep;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await save();
      return { ok: true, attempts: attempt };
    } catch (error) {
      lastError = error;
      const delay = delays[attempt - 1];
      if (attempt < attempts && delay != null) await sleep(delay);
    }
  }
  return { ok: false, attempts, error: lastError };
}
