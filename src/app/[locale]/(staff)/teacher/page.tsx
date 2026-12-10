import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export default async function TeacherPage() {
  const user = await requireRole('teacher');
  const t = await getTranslations('teacher');
  const p = await getTranslations('planning');
  const supabase = await createClient();
  const [{ data: sessions }, { data: classes }] = await Promise.all([
    supabase.from('sessions').select('id,lesson_title,session_date,status').eq('teacher_id', user.id).order('session_date', { ascending: false }).limit(12),
    supabase.from('classes').select('id,name').order('name'),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  return <div className="space-y-5">
    <h1 className="text-3xl font-bold">{t('title')}</h1><p className="text-slate-600">{t('description')}</p>
    <div className="flex flex-wrap gap-3"><Link className="inline-flex min-h-12 items-center rounded-xl bg-teal-800 px-5 font-semibold text-white" href="/teacher/sessions/new">{p('createSession')}</Link><Link className="inline-flex min-h-12 items-center rounded-xl border px-5 font-semibold" href="/teacher/sessions">{p('sessions')}</Link><Link className="inline-flex min-h-12 items-center rounded-xl border px-5 font-semibold" href="/teacher/classes">{p('students')}</Link></div>
    <div className="grid gap-4 md:grid-cols-2"><Card><h2 className="mb-3 text-xl font-bold">{p('currentSessions')}</h2>{sessions?.filter((session) => session.session_date === today && ['ready', 'running'].includes(session.status)).map((session) => <SessionDashboardLinks key={session.id} id={session.id} title={session.lesson_title} t={p} />) || <p>{t('emptySessions')}</p>}</Card><Card><h2 className="mb-3 text-xl font-bold">{p('upcomingSessions')}</h2>{sessions?.filter((session) => session.session_date > today).map((session) => <SessionDashboardLinks key={session.id} id={session.id} title={`${session.session_date} · ${session.lesson_title}`} t={p} />) || <p>{t('emptySessions')}</p>}</Card></div>
    {classes?.map((classItem) => <Card key={classItem.id} className="flex items-center justify-between"><h2 className="text-xl font-bold">{classItem.name}</h2><Link className="underline" href={`/teacher/classes?classId=${classItem.id}`}>{p('students')}</Link></Card>)}
    <h2 className="text-2xl font-bold">{p('sessions')}</h2>
    {sessions?.length ? sessions.map((session) => <Card key={session.id} className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-bold">{session.lesson_title}</h2><p>{session.session_date} · {p(`statuses.${session.status}`)}</p></div><Link className="inline-flex min-h-12 items-center rounded-xl bg-teal-800 px-5 font-semibold text-white" href={`/teacher/sessions/${session.id}`}>{t('openSession')}</Link></Card>) : <Card>{t('emptySessions')}</Card>}
  </div>;
}

function SessionDashboardLinks({ id, title, t }: { id: string; title: string; t: Awaited<ReturnType<typeof getTranslations>> }) {
  return <div className="border-b border-slate-100 py-2"><Link className="font-semibold underline" href={`/teacher/sessions/${id}`}>{title}</Link><nav aria-label={title} className="mt-1 flex flex-wrap gap-3 text-sm">{(['groups','activities','tests','students'] as const).map((item) => <Link key={item} className="underline" href={`/teacher/sessions/${id}#${item}`}>{t(`quick.${item}`)}</Link>)}</nav></div>;
}
