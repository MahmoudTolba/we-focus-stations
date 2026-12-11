'use client';

import { useRouter } from '@/i18n/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { logoutAction } from '../actions';

export function LogoutButton({ className = '' }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations('navigation');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();
  return <Button variant="secondary" className={`whitespace-nowrap ${className}`} disabled={pending} onClick={async () => {
    setPending(true);
    const result = await logoutAction(locale);
    if (!result.ok) { setPending(false); showToast('error'); return; }
    router.replace('/login');
    router.refresh();
  }}>{t('logout')}</Button>;
}
