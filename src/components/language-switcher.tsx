'use client';

import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';

export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const nextLocale = locale === 'ar' ? 'en' : 'ar';
  const switchLanguage = () => {
    document.cookie = `NEXT_LOCALE=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    router.replace(pathname, { locale: nextLocale });
  };

  return <Button type="button" variant="secondary" onClick={switchLanguage} aria-label={locale === 'ar' ? 'Switch language to English' : 'تغيير اللغة إلى العربية'}>{locale === 'ar' ? 'English' : 'العربية'}</Button>;
}
