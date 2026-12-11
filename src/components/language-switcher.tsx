'use client';

import { useLocale } from 'next-intl';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const nextLocale: AppLocale = locale === 'ar' ? 'en' : 'ar';
  function switchLocale() {
    document.cookie = `NEXT_LOCALE=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    router.replace(pathname, { locale: nextLocale });
  }
  if (compact) {
    return <button
      type="button"
      onClick={switchLocale}
      aria-label={t('language')}
      title={t('language')}
      className="flex size-10 min-h-10 min-w-10 items-center justify-center rounded-xl border border-line bg-surface text-sm font-bold text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    >
      <span aria-hidden="true">{locale === 'ar' ? 'EN' : 'ع'}</span>
    </button>;
  }
  return <Button type="button" variant="secondary" className="min-h-10 whitespace-nowrap px-3 py-2 text-sm" onClick={switchLocale} aria-label={t('language')}>
    {locale === 'ar' ? 'English' : 'العربية'}
  </Button>;
}
