import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/navigation';
import { appName, appTagline, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';

export default function LoginPage() {
  const t = useTranslations('login');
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
      <p className="mt-1 text-sm font-semibold text-brand-800 dark:text-brand-300">{appTagline(locale)}</p>
      <LoginForm />
      <Link className="mt-5 inline-block underline" href="/join">{t('joinLink')}</Link>
    </Card>
  </main>;
}
