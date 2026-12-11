import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { appCommitId, appName, APP_VERSION, schoolName } from '@/config/app';

export async function AppFooter() {
  const locale = await getLocale();
  const t = await getTranslations('common');
  const commit = appCommitId();
  return <footer className="mt-10 border-t border-slate-200 py-5 text-sm text-slate-600">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="font-semibold text-slate-800">{appName(locale)}</span>
      <span>{schoolName(locale)}</span>
      <span dir="ltr">v{APP_VERSION}{commit ? ` · ${commit}` : ''}</span>
      <span>{new Date().getFullYear()}</span>
      <Link href="/changelog" className="inline-flex min-h-8 items-center underline underline-offset-4">{t('changelog')}</Link>
    </div>
  </footer>;
}
