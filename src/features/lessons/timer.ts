export const SESSION_STATE_COLUMNS =
  'session_id,phase,round,active_assessment_id,phase_durations,phase_started_at,paused_at,paused_ms_total,updated_at' as const;
export const ROTATION_COLUMNS = 'id,group_id,round,station' as const;

export type TimerMode = 'stations' | 'traditional';
export type TimerPhase = 'setup' | 'station' | 'transition' | 'exit' | 'assessment' | 'feedback' | 'finished';

export type TimerSnapshot = {
  phase: TimerPhase;
  round: number | null;
  phase_started_at: string | null;
  paused_at: string | null;
  paused_ms_total: number;
  phase_durations: unknown;
};

export function phaseDurationSeconds(state: Pick<TimerSnapshot, 'phase' | 'phase_durations'>, mode: TimerMode): number {
  const key = mode === 'traditional' && state.phase === 'station' ? 'traditional_work' : state.phase;
  const durations = state.phase_durations;
  const value = typeof durations === 'object' && durations !== null && !Array.isArray(durations)
    ? (durations as Record<string, unknown>)[key]
    : undefined;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function calculateRemainingMs(
  state: Pick<TimerSnapshot, 'phase' | 'phase_started_at' | 'paused_at' | 'paused_ms_total' | 'phase_durations'>,
  mode: TimerMode,
  clientNowMs: number,
  serverClockOffsetMs = 0,
): number {
  const durationMs = phaseDurationSeconds(state, mode) * 1000;
  if (!state.phase_started_at || state.phase === 'finished') return 0;

  const startedAt = Date.parse(state.phase_started_at);
  const anchorTime = state.paused_at ? Date.parse(state.paused_at) : clientNowMs + serverClockOffsetMs;
  if (!Number.isFinite(startedAt) || !Number.isFinite(anchorTime)) return durationMs;

  const elapsedMs = Math.max(0, anchorTime - startedAt - Math.max(0, state.paused_ms_total));
  return Math.max(0, durationMs - elapsedMs);
}

export function nextTimedPhase(mode: TimerMode, phase: TimerPhase, round: number | null): { phase: TimerPhase; round: number | null } | null {
  if (phase === 'setup') return { phase: 'station', round: mode === 'stations' ? 1 : null };
  if (phase === 'station') {
    if (mode === 'stations' && round !== null && round < 3) return { phase: 'transition', round };
    return { phase: 'exit', round };
  }
  if (phase === 'transition') return null;
  if (phase === 'exit') return { phase: 'assessment', round };
  if (phase === 'assessment') return { phase: 'feedback', round };
  if (phase === 'feedback') return { phase: 'finished', round };
  return null;
}

export function nextStationRound(phase: TimerPhase, round: number | null): number | null {
  return phase === 'transition' && round !== null && round < 3 ? round + 1 : null;
}
