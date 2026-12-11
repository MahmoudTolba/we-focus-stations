import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { MovementParticipationPanel } from '@/features/activities/components/activity-workspace';
import type { ParticipationRecord } from '@/features/activities/queries';
import { getObservationWorkspace } from '@/features/observations/queries';
import { ObservationCard } from '@/features/observations/components/observation-card';
import { getSessionRedirections } from '@/features/redirections/queries';
import { AlertLog } from '@/features/redirections/components/alert-log';
import { getSessionQualitativeNotes } from '@/features/notes/queries';
import { QualitativeNotes } from '@/features/notes/components/qualitative-notes';
import { getSessionEvidence } from '@/features/evidence/queries';
import { EvidencePanel } from '@/features/evidence/components/evidence-panel';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { PageHeader } from '@/components/ui/page-header';

type MovementActivity = { id: string; steps: string; safety_rules: string };
type Student = { id: string; code: string; display_name: string };
type Rpc = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;

export default async function ObserverSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  await requireRole('observer'); const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,class_id,lesson_title').eq('id', sessionId).maybeSingle();
  if (!session) notFound();
  const [{ data: activities }, { data: students }, { data: attendance }, participationResult] = await Promise.all([
    supabase.from('activities').select('id,steps,safety_rules').eq('session_id', sessionId).eq('station', 'movement'),
    supabase.from('students').select('id,code,display_name').eq('class_id', session.class_id).order('code'),
    supabase.from('attendance').select('student_id,status').eq('session_id', sessionId).eq('status', 'present'),
    (supabase.rpc as unknown as Rpc)('get_teacher_activity_participation', { p_session_id: sessionId }),
  ]);
  const [observation, alerts, notes, evidence] = await Promise.all([
    getObservationWorkspace(sessionId), getSessionRedirections(sessionId), getSessionQualitativeNotes(sessionId), getSessionEvidence(sessionId),
  ]);
  const t = await getTranslations('learning');
  const ot = await getTranslations('observations');
  const rt = await getTranslations('redirections');
  const nt = await getTranslations('notes');
  const et = await getTranslations('evidence');
  const movementActivities = (activities ?? []) as unknown as MovementActivity[];
  const roster = (students ?? []) as Student[];
  const presentIds = new Set((attendance ?? []).map((row) => row.student_id));
  const presentStudents = roster.filter((student) => presentIds.has(student.id));
  const participation = (Array.isArray(participationResult.data) ? participationResult.data : []) as ParticipationRecord[];
  const ct = await getTranslations('common');
  const obt = await getTranslations('observer');
  return <main className="space-y-5"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: obt('title'), href: '/observer' }, { label: session.lesson_title }]} /><PageHeader title={session.lesson_title} description={t('movementParticipation')} />
    {movementActivities.map((activity) => <Card key={activity.id} className="space-y-4"><h2 className="text-xl font-bold">{t('stations.movement')}</h2><p className="whitespace-pre-wrap">{activity.steps}</p><p className="whitespace-pre-wrap"><strong>{t('safetyRules')}:</strong> {activity.safety_rules}</p><MovementParticipationPanel activityId={activity.id} presentStudents={presentStudents} participation={participation.filter((row) => row.activity_id === activity.id)} /></Card>)}
    {!movementActivities.length && <Card><p>{t('noMovementActivity')}</p></Card>}
    <Card className="space-y-4"><h2 className="text-xl font-bold">{ot('title')}</h2><p className="text-sm text-slate-600">{ot('windowHint')}</p><ObservationCard sessionId={sessionId} slots={observation.slots} students={observation.students} initialValues={observation.values} /></Card>
    <Card className="space-y-4"><h2 className="text-xl font-bold">{rt('title')}</h2><AlertLog sessionId={sessionId} students={presentStudents} alerts={alerts} /></Card>
    <Card className="space-y-4"><h2 className="text-xl font-bold">{nt('title')}</h2><QualitativeNotes sessionId={sessionId} students={presentStudents} notes={notes} /></Card>
    <Card className="space-y-4"><h2 className="text-xl font-bold">{et('title')}</h2><EvidencePanel sessionId={sessionId} students={presentStudents} evidence={evidence} /></Card>
  </main>;
}
