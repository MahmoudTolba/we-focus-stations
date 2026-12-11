import { describe, expect, it } from 'vitest';
import { describeFilters, filtersToSearchParams, parseDashboardFilters } from './filters';

const classId = '11111111-1111-4111-8111-111111111111';
const sessionId = '22222222-2222-4222-8222-222222222222';

describe('dashboard filter parsing (FR-27)', () => {
  it('parses valid class, period, and measurement filters', () => {
    const filters = parseDashboardFilters(new URLSearchParams({
      classId, sessionId, from: '2026-09-01', to: '2026-12-31', measurement: 'post',
    }));
    expect(filters).toEqual({ classId, sessionId, from: '2026-09-01', to: '2026-12-31', measurement: 'post' });
  });

  it('defaults missing or invalid values safely', () => {
    expect(parseDashboardFilters({})).toEqual({ classId: null, sessionId: null, from: null, to: null, measurement: 'all' });
    expect(parseDashboardFilters({ classId: 'nope', from: '31-12-2026', measurement: 'banana' }))
      .toEqual({ classId: null, sessionId: null, from: null, to: null, measurement: 'all' });
    expect(parseDashboardFilters({ from: '2026-02-30' }).from).toBeNull();
  });

  it('swaps an inverted period and round-trips through search params', () => {
    const filters = parseDashboardFilters({ classId, from: '2026-12-31', to: '2026-09-01' });
    expect(filters.from).toBe('2026-09-01');
    expect(filters.to).toBe('2026-12-31');
    const reparsed = parseDashboardFilters(filtersToSearchParams(filters));
    expect(reparsed).toEqual(filters);
    expect(describeFilters(filters)).toContain('measurement=all');
  });
});
