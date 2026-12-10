import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export default function LoginPage() {
  const t = useTranslations('login');
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-8">
    <div className="mb-5 flex justify-end"><LanguageSwitcher /></div>
    <Card><h1 className="text-3xl font-bold">{t('title')}</h1><p className="mt-2 text-slate-600">{t('description')}</p><LoginForm /><Link className="mt-5 inline-block underline" href="/join">{t('joinLink')}</Link></Card>
  </main>;
}
