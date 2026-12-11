import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function DisplayNotFound() {
  const t = await getTranslations('common');
  return <main className="mx-auto max-w-2xl space-y-4 p-8 text-center">
    <h1 className="text-3xl font-bold">{t('notFoundTitle')}</h1>
    <p className="text-white/70">{t('notFoundMessage')}</p>
    <Link href="/display" className="inline-flex min-h-12 items-center rounded-xl border border-white/30 px-5 font-semibold">{t('home')}</Link>
  </main>;
}
