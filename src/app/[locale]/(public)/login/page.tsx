import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/navigation';
import { appName, appTagline, schoolName } from '@/config/app';

export default function LoginPage() {
  const t = useTranslations('login');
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
      <p className="mt-1 text-sm font-semibold text-teal-800">{appTagline(locale)}</p>
      <LoginForm />
      <Link className="mt-5 inline-block underline" href="/join">{t('joinLink')}</Link>
    </Card>
  </main>;
}
