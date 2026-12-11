'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export default function StudentError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('common');
  return <Card className="space-y-3">
    <h1 className="text-2xl font-bold">{t('errorTitle')}</h1>
    <p className="text-slate-600">{t('errorMessage')}</p>
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={reset}>{t('tryAgain')}</Button>
      <Link href="/student" className="inline-flex min-h-12 items-center rounded-xl border border-slate-300 px-5 font-semibold">{t('home')}</Link>
    </div>
  </Card>;
}
