import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { JoinForm } from '@/features/auth/components/JoinForm';
import { appName, schoolName } from '@/config/app';

export default function JoinPage() {
  const t = useTranslations('join');
  const locale = useLocale();
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-8">
    <div className="mb-5 flex items-center justify-between gap-3">
      <div>
        <p className="font-bold text-slate-900">{appName(locale)}</p>
        <p className="text-sm text-slate-600">{schoolName(locale)}</p>
      </div>
      <LanguageSwitcher />
    </div>
    <Card>
      <PageHeader title={t('title')} description={t('description')} />
      <JoinForm />
    </Card>
  </main>;
}
