import { describe, expect, it } from 'vitest';
import { calculateRemainingMs, nextStationRound, nextTimedPhase, phaseDurationSeconds, type TimerSnapshot } from './timer';

const baseState: TimerSnapshot = {
  phase: 'station', round: 1, phase_started_at: '2026-12-10T10:00:00.000Z', paused_at: null,
  paused_ms_total: 0, phase_durations: { station: 420, traditional_work: 1380 },
};

describe('server-authoritative remaining time', () => {
  it('counts down from phase_started_at at the server-derived current time', () => {
    expect(calculateRemainingMs(baseState, 'stations', Date.parse('2026-12-10T10:01:30.000Z'))).toBe(330_000);
  });

  it('freezes at paused_at and does not count time after the pause', () => {
    const paused = { ...baseState, paused_at: '2026-12-10T10:01:30.000Z' };
    expect(calculateRemainingMs(paused, 'stations', Date.parse('2026-12-10T10:09:00.000Z'))).toBe(330_000);
  });

  it('accounts for cumulative paused time after resume', () => {
    const resumed = { ...baseState, paused_ms_total: 60_000 };
    expect(calculateRemainingMs(resumed, 'stations', Date.parse('2026-12-10T10:03:00.000Z'))).toBe(300_000);
  });

  it('supports multiple pauses by subtracting the server-recorded cumulative duration', () => {
    const resumed = { ...baseState, paused_ms_total: 95_000 };
    expect(calculateRemainingMs(resumed, 'stations', Date.parse('2026-12-10T10:04:00.000Z'))).toBe(275_000);
  });

  it('corrects client clock skew using the measured server offset', () => {
    expect(calculateRemainingMs(baseState, 'stations', Date.parse('2026-12-10T10:01:00.000Z'), 30_000)).toBe(330_000);
  });

  it('clamps at a phase boundary and uses the traditional lesson window without stations', () => {
    expect(calculateRemainingMs(baseState, 'stations', Date.parse('2026-12-10T10:07:00.000Z'))).toBe(0);
    expect(phaseDurationSeconds({ ...baseState, phase: 'station', phase_durations: { traditional_work: 1380 } }, 'traditional')).toBe(1380);
  });
});

describe('timer phase state machine', () => {
  it('advances the station lesson through all timed phases and holds at the teacher-confirmed transition', () => {
    expect(nextTimedPhase('stations', 'setup', null)).toEqual({ phase: 'station', round: 1 });
    expect(nextTimedPhase('stations', 'station', 1)).toEqual({ phase: 'transition', round: 1 });
    expect(nextStationRound('transition', 1)).toBe(2);
    expect(nextTimedPhase('stations', 'station', 3)).toEqual({ phase: 'exit', round: 3 });
    expect(nextTimedPhase('stations', 'exit', 3)).toEqual({ phase: 'assessment', round: 3 });
    expect(nextTimedPhase('stations', 'assessment', 3)).toEqual({ phase: 'feedback', round: 3 });
    expect(nextTimedPhase('stations', 'feedback', 3)).toEqual({ phase: 'finished', round: 3 });
    expect(nextTimedPhase('stations', 'transition', 1)).toBeNull();
  });

  it('runs the traditional lesson with no round number or station transitions', () => {
    expect(nextTimedPhase('traditional', 'setup', null)).toEqual({ phase: 'station', round: null });
    expect(nextTimedPhase('traditional', 'station', null)).toEqual({ phase: 'exit', round: null });
  });
});
