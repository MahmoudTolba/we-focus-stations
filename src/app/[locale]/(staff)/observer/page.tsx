import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { Card } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/server';
import { Link } from '@/i18n/navigation';

export default async function ObserverPage() {
  await requireRole('observer'); const t = await getTranslations('observer'); const supabase = await createClient();
  const { data: sessions } = await supabase.from('sessions').select('id,lesson_title,session_date,status').order('session_date', { ascending: false }).limit(50);
  return <div className="space-y-5"><Card><h1 className="text-3xl font-bold">{t('title')}</h1><p className="mt-3">{t('description')}</p></Card><Card><h2 className="mb-3 text-xl font-bold">{t('assignedSessions')}</h2>{sessions?.length ? <ul className="space-y-3">{sessions.map((session) => <li key={session.id} className="flex flex-wrap items-center justify-between gap-3"><span>{session.session_date} · {session.lesson_title}</span><Link className="min-h-12 content-center underline" href={`/observer/sessions/${session.id}`}>{t('openSession')}</Link></li>)}</ul> : <p>{t('noSessions')}</p>}</Card></div>;
}
