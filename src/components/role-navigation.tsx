import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export async function RoleNavigation({ title, children }: { title: string; children?: ReactNode }) {
  const t = await getTranslations('navigation');
  return <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-4 py-3 sm:px-6">
    <div className="font-bold text-slate-900">{title}</div>
    <nav className="flex items-center gap-2" aria-label={t('primary')}>
      {children}<Link href="/change-password" className="inline-flex min-h-12 items-center rounded-lg px-3 font-semibold hover:bg-slate-100">{t('changePassword')}</Link><LanguageSwitcher /><LogoutButton />
    </nav>
  </header>;
}
