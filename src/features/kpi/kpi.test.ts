import { describe, expect, it } from 'vitest';
import {
  alertCountKpi, completionKpi, difference, onTaskKpi, redirectionReduction, testAverageKpi, type ObservationValue,
} from './kpi';
import { pairedStudentIds } from './comparison';
import type { ClassifiableAlert } from '@/features/redirections/classification';

// Cross-check (FR-21): these fixtures feed the TypeScript functions with the
// same inputs the SQL views aggregate, and assert the values the views
// (v_kpi_completion, v_kpi_test_average, v_kpi_on_task, v_kpi_redirections)
// must return for them under security_invoker in the foundation schema:
//   completion: numerator = present & completed, denominator = present
//   test average (per assessment): numerator = sum(scores), denominator = count(scores)
//   on-task: numerator = on_task, denominator = on_task + off_task (present students)
//   redirections: numerator = counted alerts, denominator = present students
describe('KPI functions mirror the SQL views (AT-04)', () => {
  it('KPI1: 16 completed of 20 present = 80%', () => {
    const students = Array.from({ length: 20 }, (_, i) => ({ present: true, completed: i < 16 }));
    expect(completionKpi(students)).toEqual({ value: 80, numerator: 16, denominator: 20, status: 'ok' });
  });

  it('KPI2: scores summing to 160 over 20 test takers = 8/10', () => {
    const scores = Array.from({ length: 20 }, () => 8);
    expect(testAverageKpi(scores)).toEqual({ value: 8, numerator: 160, denominator: 20, status: 'ok' });
  });

  it('KPI3: 68 on-task of 80 valid observations = 85%', () => {
    const observations: ObservationValue[] = [
      ...Array.from({ length: 68 }, () => 'on_task' as const),
      ...Array.from({ length: 12 }, () => 'off_task' as const),
    ];
    expect(onTaskKpi(observations)).toEqual({ value: 85, numerator: 68, denominator: 80, status: 'ok' });
  });

  it('KPI4 + FR-23: pre 10 alerts to post 6 = 40% reduction', () => {
    const alerts = (n: number): ClassifiableAlert[] =>
      Array.from({ length: n }, () => ({ at_time: '12:45:00', is_group: false, excluded_type: null }));
    const pre = alertCountKpi(alerts(10), 20);
    const post = alertCountKpi(alerts(6), 20);
    expect(pre).toEqual({ value: 10, numerator: 10, denominator: 20, status: 'ok' });
    expect(post.value).toBe(6);
    expect(redirectionReduction(pre.value, post.value)).toEqual({ value: 40, numerator: 4, denominator: 10, status: 'ok' });
  });
});

describe('incomplete data rules (AT-05)', () => {
  it('absent and did-not-take students are never counted as zero scores', () => {
    // 2 took the test (8 and 10), 2 absent/did-not-take (null): average over takers only.
    expect(testAverageKpi([8, null, 10, null])).toEqual({ value: 9, numerator: 18, denominator: 2, status: 'ok' });
    // Completion by an absent student does not enter numerator or denominator.
    const students = [
      { present: true, completed: true },
      { present: false, completed: true },
      { present: true, completed: false },
    ];
    expect(completionKpi(students)).toEqual({ value: 50, numerator: 1, denominator: 2, status: 'ok' });
  });

  it('unavailable observations are excluded from KPI3', () => {
    const observations: ObservationValue[] = ['on_task', 'on_task', 'off_task', 'unavailable', 'unavailable'];
    expect(onTaskKpi(observations)).toEqual({ value: 66.67, numerator: 2, denominator: 3, status: 'ok' });
  });

  it('zero denominator yields not_available, never 0 or NaN', () => {
    expect(completionKpi([])).toEqual({ value: null, numerator: 0, denominator: 0, status: 'not_available' });
    expect(testAverageKpi([null, null]).status).toBe('not_available');
    expect(onTaskKpi(['unavailable']).status).toBe('not_available');
    expect(alertCountKpi([], 0).status).toBe('not_available');
    for (const value of [completionKpi([]).value, testAverageKpi([]).value, onTaskKpi([]).value]) {
      expect(value).toBeNull();
    }
  });

  it('paired comparison excludes students missing either measurement', () => {
    const pre = new Map([['ST01', 1], ['ST02', 1], ['ST03', 1]]);
    const post = new Map([['ST02', 1], ['ST03', 1], ['ST04', 1]]);
    expect(pairedStudentIds(pre, post).sort()).toEqual(['ST02', 'ST03']);
  });

  it('reduction is not available when pre is zero', () => {
    expect(redirectionReduction(0, 0).status).toBe('not_available');
    expect(redirectionReduction(0, 3).value).toBeNull();
    expect(redirectionReduction(null, 3).status).toBe('not_available');
  });

  it('group, excluded, and outside-window alerts are not in KPI4', () => {
    const alerts: ClassifiableAlert[] = [
      { at_time: '12:45:00', is_group: false, excluded_type: null },
      { at_time: '12:46:00', is_group: true, excluded_type: null },
      { at_time: '12:47:00', is_group: false, excluded_type: 'content_explanation' },
      { at_time: '12:48:00', is_group: false, excluded_type: 'transition_signal' },
      { at_time: '13:05:00', is_group: false, excluded_type: null },
      { at_time: '12:39:59', is_group: false, excluded_type: null },
    ];
    expect(alertCountKpi(alerts, 20)).toEqual({ value: 1, numerator: 1, denominator: 20, status: 'ok' });
  });

  it('percentage-point difference is post minus pre, null when either side is missing', () => {
    expect(difference(80, 85)).toBe(5);
    expect(difference(null, 85)).toBeNull();
    expect(difference(80, null)).toBeNull();
  });
});
