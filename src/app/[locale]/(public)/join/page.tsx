import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { JoinForm } from '@/features/auth/components/JoinForm';
import { appName, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';

export default function JoinPage() {
  const t = useTranslations('join');
  const locale = useLocale();
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-8">
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Logo locale={locale} size={48} variant="mark" priority decorative />
        <div>
          <p className="font-bold text-ink">{appName(locale)}</p>
          <p className="text-sm text-muted">{schoolName(locale)}</p>
        </div>
      </div>
      <span className="flex items-center gap-2"><ThemeToggle /><LanguageSwitcher /></span>
    </div>
    <Card>
      <PageHeader title={t('title')} description={t('description')} />
      <JoinForm />
    </Card>
  </main>;
}
