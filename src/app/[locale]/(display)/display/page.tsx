import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/ui/empty-state';
import { requireRole } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';

export default async function DisplayPage() {
  await requireRole('teacher');
  const t = await getTranslations('display');
  return <main className="mx-auto max-w-7xl p-8 sm:p-12"><PageHeader title={t('title')} /><div className="my-8 grid gap-6 sm:grid-cols-2"><div><p className="text-lg">{t('round')}</p><p className="mt-2 text-6xl font-extrabold">—</p></div><div><p className="text-lg">{t('timer')}</p><p className="mt-2 text-6xl font-extrabold tabular-nums">--:--</p></div></div><div className="rounded-2xl bg-paper p-4 text-slate-900"><EmptyState /></div></main>;
}
