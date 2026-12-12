import { getLocale } from 'next-intl/server';
import { appCommitId, appName, APP_VERSION, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';

export async function AppFooter() {
  const locale = await getLocale();
  const commit = appCommitId();
  return <footer className="mt-10 border-t border-line py-5 text-sm text-muted">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Logo locale={locale} size={28} variant="mark" decorative />
      <span className="font-semibold text-ink">{appName(locale)}</span>
      <span>{schoolName(locale)}</span>
      <span dir="ltr">v{APP_VERSION}{commit ? ` · ${commit}` : ''}</span>
      <span>{new Date().getFullYear()}</span>
    </div>
  </footer>;
}
