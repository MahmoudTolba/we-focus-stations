'use client';

import { useLocale } from 'next-intl';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';

export function LanguageSwitcher() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const nextLocale: AppLocale = locale === 'ar' ? 'en' : 'ar';
  function switchLocale() {
    document.cookie = `NEXT_LOCALE=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    router.replace(pathname, { locale: nextLocale });
  }
  return <Button type="button" variant="secondary" className="min-h-10 px-3 py-2 text-sm" onClick={switchLocale} aria-label={t('language')}>
    {locale === 'ar' ? 'English' : 'العربية'}
  </Button>;
}
