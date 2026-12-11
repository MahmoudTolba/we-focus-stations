'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Card } from '@/components/ui';
import { SwitchStudentForm } from '@/features/auth/components/ActionForms';
import { useRealtimeSession } from '@/hooks/use-realtime-session';
import { useServerClock } from '@/hooks/use-server-clock';
import { calculateRemainingMs } from '../timer';
import { StudentLearningContent } from '@/features/activities/components/student-learning-content';
import type { Database } from '@/types/database';

type SessionState = Database['public']['Tables']['session_state']['Row'];
type Rotation = Database['public']['Tables']['rotations']['Row'];

function formatClock(milliseconds: number) {
  const seconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function StudentLiveSession({ sessionId, mode, groupId, initialState, initialRotations }: {
  sessionId: string; mode: 'stations' | 'traditional'; groupId: string | null;
  initialState: SessionState | null; initialRotations: Rotation[];
}) {
  const t = useTranslations('student'); const timerT = useTranslations('timer');
  const { state, rotations, status } = useRealtimeSession(sessionId, initialState, initialRotations);
  const { offsetMs } = useServerClock(); const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  const remaining = state ? calculateRemainingMs(state, mode, now, offsetMs) : null;
  const rotation = state?.round ? rotations.find((row) => row.group_id === groupId && row.round === state.round) : null;
  const phase = state ? mode === 'traditional' && state.phase === 'station' ? timerT('traditionalLesson') : timerT(`phase.${state.phase}`) : t('waitingForTeacher');

  const movementActivity = mode === 'stations' && state?.phase === 'station' && rotation?.station === 'movement';
  const phaseKey = state ? `${state.phase}:${state.round ?? ''}:${state.active_assessment_id ?? ''}` : 'waiting';
  return <>
  <Card className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{t('liveStatus')}</h2><span className="text-sm" role="status">{status === 'connected' ? timerT('connection.connected') : status === 'polling' ? timerT('connection.polling') : timerT('connection.connecting')}</span></div>
    <p className="text-lg">{t('phase')}: <strong>{phase}</strong></p>
    {state?.round && mode === 'stations' && <p>{timerT('round', { number: state.round })}</p>}
    {mode === 'stations' ? <div className="rounded-2xl bg-teal-50 p-5"><p className="font-semibold">{t('currentStation')}</p><p className="mt-1 text-3xl font-bold">{rotation ? timerT(`station.${rotation.station}`) : t('waitingForTeacher')}</p></div> : <p className="rounded-2xl bg-teal-50 p-5 text-xl font-semibold">{timerT('traditionalLesson')}</p>}
    {remaining !== null && state?.phase !== 'finished' && !movementActivity && <p className="font-mono text-4xl font-bold tabular-nums" dir="ltr">{formatClock(remaining)}</p>}
    {state?.phase === 'transition' && <p className="rounded-xl border-2 border-teal-800 p-4 text-lg font-bold"><span aria-hidden="true">↔　</span>{timerT('transitionMessage')}</p>}
    {movementActivity && <p className="rounded-xl border-2 border-amber-700 p-4 text-lg font-bold"><span aria-hidden="true">🏃　</span>{t('movementDeviceReminder')}</p>}
    {state?.phase === 'station' && rotation && !movementActivity && <div className="border-t border-slate-200 pt-4"><p className="font-semibold">{t('activity')}</p><p className="mt-1">{t('activityPlaceholder')}</p></div>}
    {!state && <Badge>{t('waitingForTeacher')}</Badge>}
  </Card>
  {/* Movement shows a read-only prompt (steps/tools/safety); no input is taken. */}
  <StudentLearningContent sessionId={sessionId} phaseKey={phaseKey} />
  {!movementActivity && <SwitchStudentForm sessionId={sessionId} />}
  </>;
}
