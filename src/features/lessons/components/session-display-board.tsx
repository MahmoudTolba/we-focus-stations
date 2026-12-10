'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui';
import { useRealtimeSession } from '@/hooks/use-realtime-session';
import { useServerClock } from '@/hooks/use-server-clock';
import { calculateRemainingMs } from '../timer';
import type { Database } from '@/types/database';

type SessionState = Database['public']['Tables']['session_state']['Row'];
type Rotation = Database['public']['Tables']['rotations']['Row'];
type Group = { id: string; name: string; display_order: number };

function formatClock(milliseconds: number) {
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

export function SessionDisplayBoard({ sessionId, title, mode, initialState, initialRotations, groups }: {
  sessionId: string; title: string; mode: 'stations' | 'traditional'; initialState: SessionState | null; initialRotations: Rotation[]; groups: Group[];
}) {
  const t = useTranslations('display'); const timerT = useTranslations('timer');
  const { state, rotations, status } = useRealtimeSession(sessionId, initialState, initialRotations);
  const { offsetMs } = useServerClock(); const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(false); const [fullscreen, setFullscreen] = useState(false);
  const previousPhase = useRef(state?.phase ?? null);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  useEffect(() => {
    const handleFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => document.removeEventListener('fullscreenchange', handleFullscreen);
  }, []);
  useEffect(() => {
    if (state?.phase === 'transition' && previousPhase.current !== 'transition' && sound) {
      try {
        const context = new window.AudioContext(); const oscillator = context.createOscillator(); const gain = context.createGain();
        oscillator.frequency.value = 880; gain.gain.value = 0.12; oscillator.connect(gain); gain.connect(context.destination);
        oscillator.start(); oscillator.stop(context.currentTime + 0.18); void context.close();
      } catch { /* Sound is optional; the visual and text cue remains available. */ }
    }
    previousPhase.current = state?.phase ?? null;
  }, [sound, state?.phase]);

  const remaining = state ? calculateRemainingMs(state, mode, now, offsetMs) : null;
  const phaseLabel = state ? mode === 'traditional' && state.phase === 'station' ? timerT('traditionalLesson') : timerT(`phase.${state.phase}`) : t('waiting');
  const rows = groups.map((group) => {
    const round = state?.phase === 'transition' ? state.round : state?.phase === 'station' ? state.round : null;
    const current = round ? rotations.find((row) => row.group_id === group.id && row.round === round) : null;
    const nextRound = state?.phase === 'transition' && state.round !== null ? state.round + 1 : state?.phase === 'setup' ? 1 : state?.phase === 'station' && state.round !== null && state.round < 3 ? state.round + 1 : null;
    const next = nextRound ? rotations.find((row) => row.group_id === group.id && row.round === nextRound) : null;
    return { ...group, current: current?.station ?? null, next: next?.station ?? null };
  });

  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }

  return <main className="min-h-screen p-4 sm:p-8">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xl opacity-80">{title}</p><h1 className="text-3xl font-bold sm:text-5xl">{t('title')}</h1></div><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setSound((value) => !value)} aria-pressed={sound}>{sound ? '🔊' : '🔈'} {sound ? t('soundOn') : t('soundOff')}</Button><Button variant="secondary" onClick={toggleFullscreen}>{fullscreen ? t('exitFullscreen') : t('fullscreen')}</Button><span className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/30 px-4" role="status"><span aria-hidden="true">{status === 'connected' ? '●' : '◌'}</span>{status === 'connected' ? timerT('connection.connected') : status === 'polling' ? timerT('connection.polling') : timerT('connection.connecting')}</span></div></header>
    <section className="mt-6 rounded-3xl bg-white/10 p-4 text-center sm:mt-8 sm:p-8">
      <p className="text-2xl font-semibold sm:text-4xl">{phaseLabel}</p>
      {state?.round && mode === 'stations' && <p className="mt-2 text-xl sm:text-3xl">{t('round')} {state.round}</p>}
      <p data-testid="display-remaining" className="mt-2 font-mono text-8xl font-bold leading-none tabular-nums sm:text-[min(30vw,20rem)]" dir="ltr">{state?.phase === 'finished' ? '00:00' : remaining === null ? '—:——' : formatClock(remaining)}</p>
      {!state && <p className="mt-4 text-xl">{t('waiting')}</p>}
      {state?.phase === 'transition' && <p className="mt-5 rounded-2xl bg-white p-4 text-2xl font-bold text-slate-950 sm:text-4xl"><span aria-hidden="true">↔　</span>{t('transitionMessage')}</p>}
      {state?.phase === 'finished' && <p className="mt-4 text-2xl font-bold">{t('finished')}</p>}
    </section>
    {mode === 'stations' ? <section className="mt-6 overflow-x-auto rounded-2xl bg-white text-slate-950 sm:mt-8"><table className="w-full text-start text-xl sm:text-3xl"><thead><tr className="border-b-2 border-slate-200"><th className="p-4">{t('group')}</th><th className="p-4">{t('currentStation')}</th><th className="p-4">{t('nextStation')}</th></tr></thead><tbody>{rows.map((group) => <tr key={group.id} className="border-b border-slate-200 last:border-0"><th scope="row" className="p-4">{timerT('group')} {group.name}</th><td className="p-4"><span aria-hidden="true">{group.current ? '● ' : '— '}</span>{group.current ? timerT(`station.${group.current}`) : t('notApplicable')}</td><td className="p-4"><span aria-hidden="true">{group.next ? '→ ' : '— '}</span>{group.next ? timerT(`station.${group.next}`) : t('notApplicable')}</td></tr>)}</tbody></table></section> : <section className="mt-8 rounded-2xl bg-white p-6 text-center text-2xl font-semibold text-slate-950"><span aria-hidden="true">📘　</span>{t('traditionalNoStations')}</section>}
  </main>;
}
