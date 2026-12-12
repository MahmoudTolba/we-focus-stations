'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Card } from '@/components/ui';
import { SwitchStudentForm } from '@/features/auth/components/ActionForms';
import { StudentConnectionGuard } from '@/features/auth/components/StudentConnectionGuard';
import { useRealtimeSession, type Rotation, type SessionState } from '@/hooks/use-realtime-session';
import { useServerClock } from '@/hooks/use-server-clock';
import { calculateRemainingMs } from '../timer';
import { StudentLearningContent } from '@/features/activities/components/student-learning-content';



function formatClock(milliseconds: number) {
  const seconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function StudentLiveSession({ sessionId, mode, groupId, initialState, initialRotations, authUserId, studentId }: {
  sessionId: string; mode: 'stations' | 'traditional'; groupId: string | null;
  initialState: SessionState | null; initialRotations: Rotation[];
  authUserId?: string; studentId?: string;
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
  {authUserId && studentId && <StudentConnectionGuard authUserId={authUserId} studentId={studentId} sessionId={sessionId} />}
  <Card className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{t('liveStatus')}</h2><span className="text-sm" role="status">{status === 'connected' ? timerT('connection.connected') : status === 'polling' ? timerT('connection.polling') : timerT('connection.connecting')}</span></div>
    <p className="text-xl">{t('phase')}: <strong>{phase}</strong></p>
    {state?.round && mode === 'stations' && <p className="text-lg">{timerT('round', { number: state.round })}</p>}
    {mode === 'stations' ? <div className="rounded-2xl bg-brand-50 p-6 text-center dark:bg-white/10"><p className="text-lg font-semibold">{t('currentStation')}</p><p data-testid="student-current-station" className="mt-1 text-4xl font-bold sm:text-5xl">{rotation ? timerT(`station.${rotation.station}`) : t('waitingForTeacher')}</p></div> : <p className="rounded-2xl bg-brand-50 p-6 text-center text-3xl font-semibold dark:bg-white/10">{timerT('traditionalLesson')}</p>}
    {remaining !== null && state?.phase !== 'finished' && !movementActivity && <p className="text-center font-mono text-6xl font-bold tabular-nums sm:text-7xl" dir="ltr">{formatClock(remaining)}</p>}
    {state?.phase === 'transition' && <p className="rounded-xl border-2 border-brand-800 p-4 text-lg font-bold"><span aria-hidden="true">↔　</span>{timerT('transitionMessage')}</p>}
    {movementActivity && <p className="rounded-xl border-2 border-warning-700 p-4 text-lg font-bold"><span aria-hidden="true">🏃　</span>{t('movementDeviceReminder')}</p>}
    {state?.phase === 'station' && rotation && !movementActivity && <div className="border-t border-line pt-4"><p className="font-semibold">{t('activity')}</p><p className="mt-1">{t('activityPlaceholder')}</p></div>}
    {!state && <Badge>{t('waitingForTeacher')}</Badge>}
  </Card>
  {/* Movement shows a read-only prompt (steps/tools/safety); no input is taken. */}
  <StudentLearningContent sessionId={sessionId} phaseKey={phaseKey} />
  {!movementActivity && <SwitchStudentForm sessionId={sessionId} />}
  </>;
}
