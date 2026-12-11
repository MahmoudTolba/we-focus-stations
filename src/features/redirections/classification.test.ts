import { describe, expect, it } from 'vitest';
import { classifyAlert, isInAlertWindow, summarizeAlerts } from './classification';

describe('alert window classification (FR-20)', () => {
  it('counts individual alerts inside 12:40–13:00 only', () => {
    expect(isInAlertWindow('12:39:59')).toBe(false);
    expect(isInAlertWindow('12:40')).toBe(true);
    expect(isInAlertWindow('12:40:00')).toBe(true);
    expect(isInAlertWindow('12:59:59')).toBe(true);
    expect(isInAlertWindow('13:00')).toBe(false);
    expect(isInAlertWindow('13:00:01')).toBe(false);
    expect(classifyAlert({ at_time: '12:45:00', is_group: false, excluded_type: null })).toBe('counted');
    expect(classifyAlert({ at_time: '12:30:00', is_group: false, excluded_type: null })).toBe('outside');
  });

  it('keeps group alerts separate even inside the window', () => {
    expect(classifyAlert({ at_time: '12:45:00', is_group: true, excluded_type: null })).toBe('group');
  });

  it('keeps excluded types separate regardless of window or group', () => {
    expect(classifyAlert({ at_time: '12:45:00', is_group: false, excluded_type: 'content_explanation' })).toBe('excluded');
    expect(classifyAlert({ at_time: '12:30:00', is_group: true, excluded_type: 'transition_signal' })).toBe('excluded');
  });

  it('summarizes the running counts per bucket', () => {
    const summary = summarizeAlerts([
      { at_time: '12:41:00', is_group: false, excluded_type: null },
      { at_time: '12:50:00', is_group: false, excluded_type: null },
      { at_time: '12:44:00', is_group: true, excluded_type: null },
      { at_time: '12:44:00', is_group: false, excluded_type: 'transition_signal' },
      { at_time: '13:05:00', is_group: false, excluded_type: null },
    ]);
    expect(summary).toEqual({ counted: 2, group: 1, excluded: 1, outside: 1, total: 5 });
  });
});
