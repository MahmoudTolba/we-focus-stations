import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export default async function TeacherPage() {
  const user = await requireRole('teacher');
  const t = await getTranslations('teacher');
  const supabase = await createClient();
  const { data: sessions } = await supabase.from('sessions').select('id,lesson_title,session_date,status').eq('teacher_id', user.id).order('session_date', { ascending: false });
  return <div className="space-y-5"><h1 className="text-3xl font-bold">{t('title')}</h1><p className="text-slate-600">{t('description')}</p>
    {sessions?.length ? sessions.map((session) => <Card key={session.id} className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-bold">{session.lesson_title}</h2><p>{session.session_date} · {session.status}</p></div><Link className="inline-flex min-h-12 items-center rounded-xl bg-teal-800 px-5 font-semibold text-white" href={`/teacher/sessions/${session.id}`}>{t('openSession')}</Link></Card>) : <Card>{t('emptySessions')}</Card>}
  </div>;
}
