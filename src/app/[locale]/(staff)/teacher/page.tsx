import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Badge, sessionStatusTone } from '@/components/ui/badge';
import { Link } from '@/i18n/navigation';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';

type SessionSummary = { id: string; lesson_title: string; session_date: string; status: string };

function SessionCard({ session, t, p, ktRun, ktReport }: {
  session: SessionSummary;
  t: Awaited<ReturnType<typeof getTranslations<'teacher'>>>;
  p: Awaited<ReturnType<typeof getTranslations<'planning'>>>;
  ktRun: string;
  ktReport: string;
}) {
  return <Card className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-bold">{session.lesson_title}</h3>
      <Badge tone={sessionStatusTone(session.status)}>{p(`statuses.${session.status}`)}</Badge>
    </div>
    <p className="text-muted">{session.session_date}</p>
    <nav aria-label={session.lesson_title} className="flex flex-wrap gap-2 text-sm">
      {(['groups', 'activities', 'tests', 'students', 'alerts', 'notes', 'evidence'] as const).map((item) => (
        <Link key={item} className="inline-flex min-h-10 items-center rounded-lg bg-surface-muted px-3 font-semibold hover:bg-surface-muted dark:bg-white/10 dark:hover:bg-white/15" href={`/teacher/sessions/${session.id}#${item}`}>{p(`quick.${item}`)}</Link>
      ))}
    </nav>
    <div className="flex flex-wrap gap-2">
      <Link className="inline-flex min-h-12 items-center rounded-xl bg-brand-800 px-5 font-semibold text-white hover:bg-brand-900" href={`/teacher/sessions/${session.id}`}>{t('openSession')}</Link>
      {(session.status === 'ready' || session.status === 'running') && (
        <Link className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-5 font-semibold" href={`/teacher/sessions/${session.id}/run`}>{ktRun}</Link>
      )}
      <Link className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-5 font-semibold" href={`/teacher/sessions/${session.id}/report`}>{ktReport}</Link>
    </div>
  </Card>;
}

export default async function TeacherPage() {
  const user = await requireRole('teacher');
  const t = await getTranslations('teacher');
  const p = await getTranslations('planning');
  const kt = await getTranslations('kpi');
  const supabase = await createClient();
  const [{ data: sessions }, { data: classes }] = await Promise.all([
    supabase.from('sessions').select('id,lesson_title,session_date,status').eq('teacher_id', user.id).order('session_date', { ascending: false }).limit(12),
    supabase.from('classes').select('id,name').order('name'),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const todaySessions = (sessions ?? []).filter((s) => s.session_date === today && ['ready', 'running'].includes(s.status));
  const upcomingSessions = (sessions ?? []).filter((s) => s.session_date > today);
  return <div className="space-y-5">
    <PageHeader title={t('title')} description={t('description')} />
    <div className="flex flex-wrap gap-3">
      <Link className="inline-flex min-h-12 items-center rounded-xl bg-brand-800 px-5 font-semibold text-white hover:bg-brand-900" href="/teacher/sessions/new">{p('createSession')}</Link>
      <Link className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-5 font-semibold" href="/teacher/sessions">{p('sessions')}</Link>
      <Link className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-5 font-semibold" href="/teacher/classes">{p('students')}</Link>
    </div>
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{p('currentSessions')}</h2>
      {todaySessions.length
        ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{todaySessions.map((session) => <SessionCard key={session.id} session={session} t={t} p={p} ktRun={kt('stepRun')} ktReport={kt('reportLink')} />)}</div>
        : <EmptyState icon="◷" action={<Link className="inline-flex min-h-12 items-center rounded-xl bg-brand-800 px-5 font-semibold text-white" href="/teacher/sessions/new">{p('createSession')}</Link>} />}
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{p('upcomingSessions')}</h2>
      {upcomingSessions.length
        ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{upcomingSessions.map((session) => <SessionCard key={session.id} session={session} t={t} p={p} ktRun={kt('stepRun')} ktReport={kt('reportLink')} />)}</div>
        : <EmptyState icon="◷" action={<Link className="inline-flex min-h-12 items-center rounded-xl bg-brand-800 px-5 font-semibold text-white" href="/teacher/sessions/new">{p('createSession')}</Link>} />}
    </section>
    {classes?.map((classItem) => <Card key={classItem.id} className="flex items-center justify-between"><h2 className="text-xl font-bold">{classItem.name}</h2><Link className="inline-flex min-h-12 items-center underline" href={`/teacher/classes?classId=${classItem.id}`}>{p('students')}</Link></Card>)}
    <section className="space-y-3">
      <h2 className="text-2xl font-bold">{p('sessions')}</h2>
      {sessions?.length ? sessions.map((session) => (
        <Card key={session.id} className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold">{session.lesson_title}</h3>
            <p className="flex items-center gap-2 text-muted">{session.session_date} <Badge tone={sessionStatusTone(session.status)}>{p(`statuses.${session.status}`)}</Badge></p>
          </div>
          <Link className="inline-flex min-h-12 items-center rounded-xl bg-brand-800 px-5 font-semibold text-white hover:bg-brand-900" href={`/teacher/sessions/${session.id}`}>{t('openSession')}</Link>
        </Card>
      )) : <Card>{t('emptySessions')}</Card>}
    </section>
  </div>;
}
