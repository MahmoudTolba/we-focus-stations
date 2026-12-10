import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { requireSessionTeacher } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { GenerateJoinCodeForm } from '@/features/auth/components/ActionForms';
import { Card } from '@/components/ui/card';

export default async function TeacherSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const { session } = await requireSessionTeacher(sessionId);
  const t = await getTranslations('teacher');
  const supabase = await createClient();
  const { data: activeCode } = await supabase.from('join_codes').select('code,expires_at')
    .eq('session_id', session.id).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return <div className="mx-auto max-w-2xl space-y-5"><h1 className="text-3xl font-bold">{session.lesson_title}</h1>
    <Card><h2 className="text-lg font-semibold">{t('joinCode')}</h2>{activeCode ? <p className="py-4 text-center text-3xl font-bold tracking-[0.2em]" dir="ltr">{activeCode.code}</p> : <p className="py-4 text-slate-600">{t('noCode')}</p>}
      {session.status === 'finished' ? <p className="text-slate-600">{t('sessionUnavailable')}</p> : <GenerateJoinCodeForm sessionId={session.id} />}</Card>
    <p>{session.session_date}</p></div>;
}
