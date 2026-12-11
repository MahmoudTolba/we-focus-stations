import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { appName, appTagline, schoolName } from '@/config/app';

export default function HomePage() {
  const t = useTranslations('landing');
  const locale = useLocale();
  return <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8">
    <header className="flex items-center justify-between gap-4"><span className="font-bold tracking-tight">{appName(locale)}</span><LanguageSwitcher /></header>
    <section className="grid flex-1 items-center gap-10 py-16 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="max-w-2xl">
        <Badge>{t('eyebrow')}</Badge>
        <h1 className="mt-6 text-5xl font-extrabold tracking-tight text-slate-950 sm:text-6xl">{appName(locale)}</h1>
        <p className="mt-3 text-2xl font-semibold text-teal-800">{appTagline(locale)}</p>
        <p className="mt-6 max-w-xl text-xl leading-9 text-slate-700">{t('description')}</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/login" className="inline-flex min-h-12 items-center rounded-xl bg-teal-800 px-5 py-3 font-semibold text-white">{t('loginCta')}</Link><Link href="/join" className="inline-flex min-h-12 items-center rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold">{t('studentJoin')}</Link></div>
      </div>
      <Card className="space-y-4">
        <h2 className="text-xl font-bold">{t('stations')}</h2>
        {[t('digital'), t('movement'), t('written')].map((station, index) => <div key={station} className="flex min-h-16 items-center gap-4 rounded-xl bg-slate-50 p-4"><span className="grid size-10 place-items-center rounded-full bg-teal-100 font-bold text-teal-900">{index + 1}</span><span className="text-lg font-semibold">{station}</span></div>)}
      </Card>
    </section>
    <footer className="border-t border-slate-200 py-5 text-sm text-slate-600">{schoolName(locale)}</footer>
  </main>;
}
