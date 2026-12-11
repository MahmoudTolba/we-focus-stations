import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getTeacherSessions } from '@/features/lessons/queries';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { sessionFilterSchema } from '@/features/lessons/schemas';
import { PageHeader } from '@/components/ui/page-header';

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ status?: string; classId?: string; page?: string }> }) {
  const user = await requireRole('teacher', 'admin'); const rawFilters = await searchParams; const parsed = sessionFilterSchema.safeParse(rawFilters); const filters = parsed.success ? parsed.data : { page: 1 as const }; const page = filters.page;
  const [{ data: result, count }, { data: classes }] = await Promise.all([
    getTeacherSessions(user.id, { status: filters.status, classId: filters.classId, page, admin: user.role === 'admin' }),
    (await createClient()).from('classes').select('id,name').order('name'),
  ]);
  const t = await getTranslations('planning'); const pages = Math.max(1, Math.ceil((count ?? 0) / 10));
  return <div className="space-y-4"><PageHeader title={t('sessions')} />
    <form className="flex flex-wrap gap-3 rounded-xl bg-surface p-4"><select className="min-h-12 rounded-xl border px-3" name="status" defaultValue={filters.status ?? ''}><option value="">{t('allStatuses')}</option>{(['draft','ready','running','finished'] as const).map((status) => <option key={status} value={status}>{t(`statuses.${status}`)}</option>)}</select><select name="classId" className="min-h-12 rounded-xl border px-3" defaultValue={filters.classId ?? ''}><option value="">{t('allClasses')}</option>{classes?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button className="min-h-12 rounded-xl bg-brand-800 px-4 text-white">{t('filter')}</button></form>
    {result?.map((session) => <Card key={session.id} className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-bold">{session.lesson_title}</h2><p>{session.session_date} · {session.start_time.slice(0,5)}–{session.end_time.slice(0,5)}</p></div><Link className="min-h-12 content-center rounded-xl bg-brand-800 px-5 text-white" href={`/teacher/sessions/${session.id}`}>{t('open')}</Link></Card>)}
    <nav className="flex items-center gap-4"><span>{t('page', { page, pages })}</span>{page > 1 && <Link href={`/teacher/sessions?${new URLSearchParams({ ...filters, page: String(page - 1) })}`}>{t('previous')}</Link>}{page < pages && <Link href={`/teacher/sessions?${new URLSearchParams({ ...filters, page: String(page + 1) })}`}>{t('next')}</Link>}</nav>
  </div>;
}
