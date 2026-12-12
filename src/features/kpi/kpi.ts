import { classifyAlert, type ClassifiableAlert } from '@/features/redirections/classification';
import type { Database } from '@/types/database';

export type ObservationValue = Database['public']['Enums']['observation_value'];
export type KpiStatus = 'ok' | 'not_available';
export type KpiResult = { value: number | null; numerator: number; denominator: number; status: KpiStatus };

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function result(numerator: number, denominator: number, value: number | null): KpiResult {
  if (denominator === 0) return { value: null, numerator, denominator, status: 'not_available' };
  return { value, numerator, denominator, status: 'ok' };
}

// Mirrors v_kpi_completion: denominator = present students, numerator =
// present students who completed the individual task.
export function completionKpi(students: readonly { present: boolean; completed: boolean }[]): KpiResult {
  const present = students.filter((s) => s.present);
  const completed = present.filter((s) => s.completed).length;
  return result(completed, present.length, present.length ? round2((completed / present.length) * 100) : null);
}

// Mirrors v_kpi_test_average for one assessment: sum of scores / number who
// took the test. Null scores (absent / did not take) are excluded, never 0.
export function testAverageKpi(scores: readonly (number | null)[]): KpiResult {
  const taken = scores.filter((s): s is number => s != null);
  const sum = taken.reduce((total, s) => total + s, 0);
  return result(sum, taken.length, taken.length ? round2(sum / taken.length) : null);
}

// Mirrors v_kpi_on_task: on-task / valid (on-task + off-task) observations.
// "unavailable" observations are excluded from both numbers.
export function onTaskKpi(observations: readonly ObservationValue[]): KpiResult {
  const onTask = observations.filter((v) => v === 'on_task').length;
  const valid = observations.filter((v) => v === 'on_task' || v === 'off_task').length;
  return result(onTask, valid, valid ? round2((onTask / valid) * 100) : null);
}

// Mirrors v_kpi_redirections numerator/denominator: counted alerts are
// individual, inside 12:42 <= t < 13:02, and not excluded. The value is the
// alert COUNT (alerts are reported as counts, not percentages).
export function alertCountKpi(alerts: readonly ClassifiableAlert[], presentCount: number): KpiResult {
  const counted = alerts.filter((alert) => classifyAlert(alert) === 'counted').length;
  return result(counted, presentCount, presentCount === 0 ? null : counted);
}

// Percentage-point difference (post - pre) for percentage KPIs, or the plain
// post - pre count difference for alerts. Null when either side is missing.
export function difference(pre: number | null, post: number | null): number | null {
  if (pre == null || post == null) return null;
  return round2(post - pre);
}

// FR-23: (pre - post) / pre x 100, only when pre > 0.
export function redirectionReduction(pre: number | null, post: number | null): KpiResult {
  if (pre == null || post == null || pre <= 0) {
    return { value: null, numerator: 0, denominator: pre ?? 0, status: 'not_available' };
  }
  return { value: round2(((pre - post) / pre) * 100), numerator: pre - post, denominator: pre, status: 'ok' };
}
