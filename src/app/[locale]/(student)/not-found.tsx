import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export default async function StudentNotFound() {
  const t = await getTranslations('common');
  return <Card className="space-y-3">
    <h1 className="text-2xl font-bold">{t('notFoundTitle')}</h1>
    <p className="text-slate-600">{t('notFoundMessage')}</p>
    <Link href="/student" className="inline-flex min-h-12 items-center rounded-xl bg-teal-800 px-5 font-semibold text-white">{t('home')}</Link>
  </Card>;
}
