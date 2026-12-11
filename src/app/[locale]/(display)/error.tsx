'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default function DisplayError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('common');
  return <main className="mx-auto max-w-2xl space-y-4 p-8 text-center">
    <h1 className="text-3xl font-bold">{t('errorTitle')}</h1>
    <p className="text-white/70">{t('errorMessage')}</p>
    <div className="flex flex-wrap justify-center gap-2">
      <Button type="button" onClick={reset}>{t('tryAgain')}</Button>
      <Link href="/display" className="inline-flex min-h-12 items-center rounded-xl border border-white/30 px-5 font-semibold">{t('home')}</Link>
    </div>
  </main>;
}
