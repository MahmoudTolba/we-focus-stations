'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { appName } from '@/config/app';
import { activeNavHref, roleNavItems, type NavItem } from '@/config/navigation';
import { roleHomePath, type AppRole } from '@/lib/auth/authorization';
import { useLocale } from 'next-intl';

function NavList({ role, activeHref, onNavigate }: { role: AppRole; activeHref: string | null; onNavigate?: () => void }) {
  const t = useTranslations('navigation');
  return <nav aria-label={t('primary')} className="flex flex-col gap-1">
    {roleNavItems(role).map((item: NavItem) => {
      const active = activeHref === item.href;
      return <Link
        key={`${item.labelKey}-${item.href}`}
        href={item.href}
        prefetch
        aria-current={active ? 'page' : undefined}
        onClick={onNavigate}
        className={`flex min-h-12 items-center rounded-xl border-s-4 px-4 py-2 font-semibold ${active ? 'border-teal-800 bg-teal-50 text-teal-900' : 'border-transparent text-slate-700 hover:bg-slate-100'}`}
      >
        {t(item.labelKey)}
      </Link>;
    })}
  </nav>;
}

function UserBlock({ fullName, role, onNavigate }: { fullName: string; role: AppRole; onNavigate?: () => void }) {
  const t = useTranslations('navigation');
  const rt = useTranslations('roles');
  const ct = useTranslations('common');
  return <div className="space-y-2 border-t border-slate-200 pt-3">
    <p className="flex flex-wrap items-center gap-2 px-2">
      <span className="min-w-0 truncate font-semibold">{fullName}</span>
      <Badge>{rt(role)}</Badge>
    </p>
    <Link href="/change-password" onClick={onNavigate} className="flex min-h-12 items-center rounded-xl px-4 font-semibold hover:bg-slate-100">{t('changePassword')}</Link>
    <div className="flex items-center gap-2 px-2">
      <LanguageSwitcher />
      <LogoutButton />
      <span className="sr-only">{ct('home')}</span>
    </div>
  </div>;
}

export function AppShell({ fullName, role, children, footer }: {
  fullName: string;
  role: AppRole;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations('navigation');
  const ct = useTranslations('common');
  const pathname = usePathname();
  const activeHref = activeNavHref(pathname, role);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const homeHref = roleHomePath(role);
  const brand = appName(locale);

  const sidebar = (
    <div className="flex h-full flex-col gap-4 p-4">
      <Link href={homeHref} className="flex min-h-12 items-center px-2 text-lg font-bold text-teal-900">{brand}</Link>
      <NavList role={role} activeHref={activeHref} onNavigate={() => setDrawerOpen(false)} />
      <div className="mt-auto"><UserBlock fullName={fullName} role={role} onNavigate={() => setDrawerOpen(false)} /></div>
    </div>
  );

  return <div className="min-h-screen bg-slate-50 md:flex">
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-e border-slate-200 bg-white md:block" aria-label={t('primary')}>
      {sidebar}
    </aside>

    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 md:hidden">
        <Link href={homeHref} className="flex min-h-12 items-center font-bold text-teal-900">{brand}</Link>
        <button
          type="button"
          aria-expanded={drawerOpen}
          aria-controls="app-drawer"
          aria-label={drawerOpen ? t('closeMenu') : ct('openMenu')}
          onClick={() => setDrawerOpen((open) => !open)}
          className="flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-slate-300 text-xl font-bold"
        >
          <span aria-hidden="true">{drawerOpen ? '✕' : '☰'}</span>
        </button>
      </header>

      {drawerOpen && (
        <div id="app-drawer" className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={t('primary')}>
          <button type="button" aria-label={t('closeMenu')} className="absolute inset-0 bg-slate-950/50" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-72 max-w-[85vw] overflow-y-auto bg-white shadow-xl">
            {sidebar}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl p-4 sm:p-6">
        {children}
        {footer}
      </main>
    </div>
  </div>;
}
