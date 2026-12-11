import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getQuickEntryData, getSessionPlanning } from '@/features/lessons/queries';
import { GroupPlanner } from '@/features/lessons/components/group-planner';
import { SessionActions } from '@/features/lessons/components/session-actions';
import { QuickEntryGrid } from '@/features/lessons/components/quick-entry-grid';
import { Badge, Card } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import type { GroupName } from '@/features/lessons/planning';
import { GenerateJoinCodeForm } from '@/features/auth/components/ActionForms';
import { getSessionActivityWorkspace } from '@/features/activities/queries';
import { ActivityWorkspace } from '@/features/activities/components/activity-workspace';
import { getSessionAssessmentWorkspace } from '@/features/assessments/queries';
import { AssessmentWorkspace } from '@/features/assessments/components/assessment-workspace';
import { getSessionRedirections } from '@/features/redirections/queries';
import { AlertLog } from '@/features/redirections/components/alert-log';
import { getSessionQualitativeNotes } from '@/features/notes/queries';
import { QualitativeNotes } from '@/features/notes/components/qualitative-notes';
import { getSessionEvidence } from '@/features/evidence/queries';
import { EvidencePanel } from '@/features/evidence/components/evidence-panel';

export default async function SessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireRole('teacher','admin'); const { sessionId } = await params; const data = await getSessionPlanning(sessionId);
  if (!data.session || (user.role === 'teacher' && data.session.teacher_id !== user.id)) notFound();
  const t = await getTranslations('planning'); const initial = { A: [] as string[], B: [] as string[], C: [] as string[] };
  for (const member of data.members) { const group = data.groups.find((item) => item.id === member.group_id); if (group && group.name in initial) initial[group.name as GroupName].push(member.student_id); }
  const sourceClient = await createClient();
  const [{ data: allSessions }, activityData, assessmentData, { data: taskCompletions }, quickEntry, alerts, notes, evidence] = await Promise.all([
    sourceClient.from('sessions').select('id,lesson_title').eq('teacher_id', data.session.teacher_id).order('session_date', { ascending: false }).limit(50),
    getSessionActivityWorkspace(sessionId), getSessionAssessmentWorkspace(sessionId),
    sourceClient.from('individual_task_completion').select('student_id,completed,on_time').eq('session_id', sessionId),
    getQuickEntryData(sessionId),
    getSessionRedirections(sessionId), getSessionQualitativeNotes(sessionId), getSessionEvidence(sessionId),
  ]);
  const rt = await getTranslations('redirections'); const nt = await getTranslations('notes'); const et = await getTranslations('evidence'); const kt = await getTranslations('kpi');
  const defaultAssessmentId = (
    (data.session.measurement_type === 'pre' ? quickEntry.assessments.find((a) => a.kind === 'pre') : undefined)
    ?? quickEntry.assessments.find((a) => a.kind === 'post')
    ?? quickEntry.assessments.find((a) => a.kind === 'pre')
    ?? null
  )?.id ?? null;
  const locked = data.session.status === 'running' || data.session.status === 'finished' || data.session.approved_at !== null;
  const resultsLocked = data.session.status === 'finished' || data.session.approved_at !== null;
  const presentStudents = data.roster.filter((student) => data.attendance.some((record) => record.student_id === student.id && record.status === 'present'));
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">{data.session.lesson_title}</h1><p>{data.session.session_date} · {data.session.start_time.slice(0,5)}–{data.session.end_time.slice(0,5)}</p></div><div className="flex items-center gap-3">{!locked && <Link className="underline" href={`/teacher/sessions/${sessionId}/edit`}>{t('editSession')}</Link>}<Link className="underline" href={`/teacher/sessions/${sessionId}/report`}>{kt('reportLink')}</Link><Badge>{t(`statuses.${data.session.status}`)}</Badge></div></div>
    <Card><h2 className="mb-3 text-xl font-bold">{t('sessionWorkflow')}</h2><SessionActions sessionId={sessionId} status={data.session.status} approved={!!data.session.approved_at} sources={allSessions ?? []} templates={data.templates} /></Card>
    {user.role === 'teacher' && ['ready','running'].includes(data.session.status) && <section aria-label={t('joinCode')}><h2 className="mb-3 text-2xl font-bold">{t('joinCode')}</h2><GenerateJoinCodeForm sessionId={sessionId} /></section>}
    <nav className="flex flex-wrap gap-3">{['groups','activities','tests','students','alerts','notes','evidence'].map((key) => <a className="min-h-12 content-center rounded-xl border bg-white px-4" href={`#${key}`} key={key}>{t(`quick.${key}`)}</a>)}</nav>
    {data.session.mode === 'stations' && <section id="groups" className="space-y-3"><h2 className="text-2xl font-bold">{t('groups')}</h2><GroupPlanner sessionId={sessionId} roster={data.roster} initialGroups={initial} locked={locked} /></section>}
    <section id="activities" className="space-y-3"><Card><h2 className="text-xl font-bold">{t('activities')}</h2><p>{t('noActivitiesDescription')}</p></Card>{user.role === 'teacher' ? <ActivityWorkspace sessionId={sessionId} activities={activityData.activities} attempts={activityData.attempts} participation={activityData.participation} presentStudents={presentStudents} locked={locked} resultsLocked={resultsLocked} /> : <Card>{activityData.activities.map((activity) => <p key={activity.id}>{activity.title}</p>)}</Card>}</section>
    <section id="tests" className="space-y-3"><Card><h2 className="text-xl font-bold">{t('tests')}</h2><p>{t('assessmentFuture')}</p></Card>{user.role === 'teacher' && <AssessmentWorkspace sessionId={sessionId} assessments={assessmentData.assessments} attempts={assessmentData.attempts} presentStudents={presentStudents} task={assessmentData.task} completions={taskCompletions ?? []} locked={locked} resultsLocked={resultsLocked} phase={assessmentData.state?.phase ?? null} activeAssessmentId={assessmentData.state?.active_assessment_id ?? null} />}</section>
    <section id="alerts"><Card><h2 className="mb-3 text-xl font-bold">{rt('title')}</h2><AlertLog sessionId={sessionId} students={data.roster} alerts={alerts} readOnly /></Card></section>
    <section id="notes"><Card><h2 className="mb-3 text-xl font-bold">{nt('title')}</h2><QualitativeNotes sessionId={sessionId} students={data.roster} notes={notes} readOnly /></Card></section>
    <section id="evidence"><Card><h2 className="mb-3 text-xl font-bold">{et('title')}</h2><EvidencePanel sessionId={sessionId} students={data.roster} evidence={evidence} readOnly /></Card></section>
    <section id="students"><Card><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="mb-3 text-xl font-bold">{t('students')}</h2><Link className="min-h-12 content-center underline" href={`/teacher/sessions/${sessionId}/paper-forms`}>{t('printPaperForms')}</Link></div><div className="overflow-x-auto"><table className="w-full text-start"><thead><tr><th>{t('studentCode')}</th><th>{t('studentName')}</th><th>{t('group')}</th></tr></thead><tbody>{data.roster.map((student) => <tr key={student.id}><td>{student.code}</td><td>{student.display_name}</td><td>{data.groups.find((group) => data.members.some((member) => member.student_id === student.id && member.group_id === group.id))?.name ?? '—'}</td></tr>)}</tbody></table></div><h3 className="mb-3 mt-6 text-xl font-bold">{t('quickEntry')}</h3>{user.role === 'teacher' ? <QuickEntryGrid sessionId={sessionId} students={data.roster} attendance={data.attendance} completions={quickEntry.completions} assessments={quickEntry.assessments} scoreByAssessment={quickEntry.scoreByAssessment} defaultAssessmentId={defaultAssessmentId} disabled={resultsLocked} /> : <p>{t('notAvailable')}</p>}</Card></section>
    <Link className="underline" href="/teacher">{t('teacherHome')}</Link>
  </div>;
}
