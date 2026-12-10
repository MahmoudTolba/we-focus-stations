import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireSessionTeacher } from '@/lib/auth';
export default async function SessionDisplayPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const { session } = await requireSessionTeacher(sessionId);
  const t = await getTranslations('display');
  return <main className="grid min-h-screen place-items-center p-8 text-center"><div><p className="mb-6 text-2xl">{session.lesson_title}</p><h1 className="text-5xl font-bold">{t('title')}</h1><p className="mt-4">{t('round')}: — · {t('timer')}: —</p></div></main>;
}
