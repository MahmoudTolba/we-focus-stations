import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function LoginPage() {
  const t = useTranslations('login');
  const home = useTranslations('common');
  return <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-5 py-6 sm:px-8">
    <header className="flex items-center justify-between gap-4"><Link href="/" className="font-bold">WE Focus Stations</Link><LanguageSwitcher /></header>
    <div className="grid flex-1 place-items-center py-12"><Card className="w-full max-w-lg">
      <h1 className="text-3xl font-bold">{t('title')}</h1><p className="mt-2 text-slate-600">{t('description')}</p>
      <form className="mt-8 space-y-5">
        <label className="block space-y-2"><span className="font-semibold">{t('email')}</span><Input type="email" autoComplete="username" /></label>
        <label className="block space-y-2"><span className="font-semibold">{t('password')}</span><Input type="password" autoComplete="current-password" /></label>
        <Button type="button" className="w-full">{t('submit')}</Button>
      </form>
      <div className="my-6 border-t border-slate-200" />
      <h2 className="text-xl font-bold">{t('studentJoin')}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2"><span className="font-semibold">{t('sessionCode')}</span><Input inputMode="numeric" /></label>
        <label className="block space-y-2"><span className="font-semibold">{t('studentCode')}</span><Input inputMode="text" /></label>
      </div>
      <p className="mt-6"><Link href="/" className="font-semibold text-teal-900 underline">{home('home')}</Link></p>
    </Card></div>
  </main>;
}
