'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { useRealtimeSession, type Rotation, type SessionState } from '@/hooks/use-realtime-session';
import { useServerClock } from '@/hooks/use-server-clock';
import { runTimerAction } from '../timer-actions';
import { calculateRemainingMs } from '../timer';
import type { Database } from '@/types/database';

type Group = { id: string; name: string; display_order: number; memberCount: number };
type SessionStatus = Database['public']['Enums']['session_status'];

function formatClock(milliseconds: number) {
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

export function SessionRunPanel({ sessionId, mode, sessionStatus, approved, initialState, initialRotations, groups }: {
  sessionId: string; mode: 'stations' | 'traditional'; sessionStatus: SessionStatus;
  approved: boolean;
  initialState: SessionState | null; initialRotations: Rotation[]; groups: Group[];
}) {
  const t = useTranslations('timer'); const { showToast } = useToast(); const router = useRouter();
  const { state, rotations, status: connection, refresh } = useRealtimeSession(sessionId, initialState, initialRotations);
  const { offsetMs, sync } = useServerClock();
  const [clientNow, setClientNow] = useState(() => Date.now());
  const [stationMinutes, setStationMinutes] = useState(7);
  const [reason, setReason] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const automaticAdvance = useRef<string | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setClientNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const remainingMs = state ? calculateRemainingMs(state, mode, clientNow, offsetMs) : null;

  useEffect(() => {
    // Re-arm the auto-advance guard whenever time remains again (e.g. after a
    // clock correction), otherwise a failed first attempt would block retries.
    if (state && remainingMs != null && remainingMs > 0) automaticAdvance.current = null;
    if (!state || remainingMs !== 0 || state.paused_at || state.phase === 'transition' || state.phase === 'finished') return;
    const attemptKey = `${state.updated_at}:${state.phase}:${state.round ?? ''}`;
    if (automaticAdvance.current === attemptKey) return;
    automaticAdvance.current = attemptKey;
    let disposed = false;
    let retry: number | undefined;
    const advance = async () => {
      try {
        const result = await runTimerAction({ sessionId, action: 'advance_phase' });
        if (disposed) return;
        if (result.ok) {
          await sync(); await refresh(); router.refresh();
        } else if (result.error === 'invalid_transition') {
          retry = window.setTimeout(advance, 1000);
        }
      } catch {
        if (!disposed) retry = window.setTimeout(advance, 2000);
      }
    };
    void advance();
    return () => { disposed = true; if (retry !== undefined) window.clearTimeout(retry); };
  }, [mode, refresh, remainingMs, router, sessionId, state, sync]);

  async function perform(action: 'start' | 'pause' | 'resume' | 'end_round' | 'transition_confirm' | 'adjust_duration' | 'finish') {
    if (busyAction || approved) return;
    if (mode === 'traditional' && ['pause', 'resume', 'finish'].includes(action) && reason.trim().length < 3) {
      showToast('error', t('errors.reason_required')); return;
    }
    setBusyAction(action);
    let result;
    try {
      result = await runTimerAction({ sessionId, action, ...(action === 'start' || action === 'adjust_duration' ? { stationMinutes } : {}), ...(reason.trim() ? { reason: reason.trim() } : {}) });
    } catch {
      setBusyAction(null); showToast('error', t('errors.timer_failed')); return;
    }
    setBusyAction(null);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    void sync(result.data.serverNow);
    await refresh();
    router.refresh();
    if (action !== 'start') showToast('success', t('saved'));
    setReason('');
  }

  const phaseName = state ? (mode === 'traditional' && state.phase === 'station' ? t('traditionalLesson') : t(`phase.${state.phase}`)) : t('notStarted');
  const currentRound = state?.round ?? null;
  const assignments = groups.map((group) => {
    const currentRoundNumber = state?.phase === 'transition' ? state.round : state?.phase === 'station' ? state.round : null;
    const current = currentRoundNumber ? rotations.find((rotation) => rotation.group_id === group.id && rotation.round === currentRoundNumber) : null;
    const nextRound = state?.phase === 'transition' && state.round !== null ? state.round + 1 : state?.phase === 'station' && state.round !== null && state.round < 3 ? state.round + 1 : null;
    const next = nextRound ? rotations.find((rotation) => rotation.group_id === group.id && rotation.round === nextRound) : null;
    return { ...group, current: current?.station ?? null, next: next?.station ?? null };
  });

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{t('panelTitle')}</h2><ConnectionStatus status={connection} t={t} /></div>
    {state ? <section className="rounded-3xl bg-stage p-5 text-center text-white sm:p-8"><p className="text-xl font-semibold">{phaseName}</p>{currentRound !== null && mode === 'stations' && <p className="mt-2 text-xl">{t('round', { number: currentRound })}</p>}<p data-testid="timer-remaining" className="mt-2 font-mono text-7xl font-bold tabular-nums text-accent-400 sm:text-9xl" dir="ltr">{state.phase === 'finished' ? '00:00' : formatClock(remainingMs ?? 0)}</p><p className="mt-2 text-base">{state.paused_at ? t('paused') : state.phase === 'transition' && remainingMs === 0 ? t('transitionReady') : t('remaining')}</p></section> : <section className="rounded-3xl bg-stage p-6 text-center text-white"><p className="text-2xl">{t('notStarted')}</p><p className="mt-2">{t('introDefault')}</p></section>}

    {mode === 'stations' && <section className="grid gap-3 sm:grid-cols-3" aria-label={t('rotationTable')}>
      {assignments.map((group) => <article key={group.id} className="rounded-2xl border border-line bg-surface p-4"><h3 className="text-xl font-bold">{t('group')} {group.name} <span className="text-base font-normal">({t('studentsCount', { count: group.memberCount })})</span></h3><p className="mt-3">{t('currentStation')}: <strong>{group.current ? t(`station.${group.current}`) : t('notAvailable')}</strong></p><p className="mt-1">{t('nextStation')}: <strong>{group.next ? t(`station.${group.next}`) : t('notAvailable')}</strong></p><ol className="mt-3 list-inside list-decimal border-t pt-3" aria-label={t('allRounds')}>
        {[1, 2, 3].map((round) => { const station = rotations.find((rotation) => rotation.group_id === group.id && rotation.round === round)?.station; return <li key={round}>{t('round', { number: round })}: {station ? t(`station.${station}`) : t('notAvailable')}</li>; })}
      </ol></article>)}
    </section>}

    {mode === 'traditional' && <label className="block space-y-2 rounded-xl border border-line bg-surface p-4"><span className="font-semibold">{t('reason')}</span><Input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder={t('reasonHelp')} /><span className="text-sm text-muted">{t('reasonRequiredTraditional')}</span></label>}

    {!state && sessionStatus === 'ready' && !approved && <div className="flex flex-wrap items-end gap-3">{mode === 'stations' && <label className="w-48 space-y-2"><span className="font-semibold">{t('stationDuration')}</span><Select value={stationMinutes} onChange={(event) => setStationMinutes(Number(event.target.value))}><option value={5}>5 {t('minutes')}</option><option value={6}>6 {t('minutes')}</option><option value={7}>7 {t('minutes')}</option></Select></label>}<Button size="lg" onClick={() => perform('start')} disabled={!!busyAction}>{busyAction ? t('working') : t('start')}</Button></div>}

    {state && state.phase !== 'finished' && !approved && <div className="space-y-4">
      <div className="flex flex-wrap gap-3">{state.paused_at ? <Button size="lg" onClick={() => perform('resume')} disabled={!!busyAction}>{t('resume')}</Button> : <Button size="lg" variant="secondary" onClick={() => perform('pause')} disabled={!!busyAction}>{t('pause')}</Button>}
        {mode === 'stations' && state.phase === 'station' && <Button size="lg" variant="secondary" onClick={() => perform('end_round')} disabled={!!busyAction}>{t('endRoundEarly')}</Button>}
        {mode === 'stations' && state.phase === 'transition' && <Button size="lg" onClick={() => perform('transition_confirm')} disabled={!!busyAction}>{t('confirmTransition')}</Button>}
        <Button size="lg" variant="secondary" onClick={() => perform('finish')} disabled={!!busyAction}>{t('finish')}</Button>
      </div>
      {mode === 'stations' && <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4"><label className="w-48 space-y-2"><span className="font-semibold">{t('stationDuration')}</span><Select value={stationMinutes} onChange={(event) => setStationMinutes(Number(event.target.value))}><option value={5}>5 {t('minutes')}</option><option value={6}>6 {t('minutes')}</option><option value={7}>7 {t('minutes')}</option></Select></label><Button variant="secondary" onClick={() => perform('adjust_duration')} disabled={!!busyAction}>{t('changeDuration')}</Button></div>}
    </div>}
    {state?.phase === 'finished' && <Badge className="bg-emerald-100 text-emerald-900">{t('phase.finished')}</Badge>}
  </div>;
}

function ConnectionStatus({ status, t }: { status: 'connecting' | 'connected' | 'polling'; t: ReturnType<typeof useTranslations<'timer'>> }) {
  const label = status === 'connected' ? t('connection.connected') : status === 'polling' ? t('connection.polling') : t('connection.connecting');
  return <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm" role="status"><span aria-hidden="true">{status === 'connected' ? '●' : '◌'}</span>{label}</span>;
}
