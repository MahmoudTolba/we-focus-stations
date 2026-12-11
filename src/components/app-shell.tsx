'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { appName } from '@/config/app';
import { ThemeToggle } from '@/components/theme-toggle';
import { activeNavHref, parseSidebarCollapsed, roleNavItems, SIDEBAR_COOKIE_NAME, type NavItem } from '@/config/navigation';
import { roleHomePath, type AppRole } from '@/lib/auth/authorization';
import { displayNameInitials } from '@/lib/auth/display-name';
import { useLocale } from 'next-intl';

function NavList({ role, activeHref, collapsed = false, onNavigate }: {
  role: AppRole; activeHref: string | null; collapsed?: boolean; onNavigate?: () => void;
}) {
  const t = useTranslations('navigation');
  return <nav aria-label={t('primary')} className="flex flex-col gap-1">
    {roleNavItems(role).map((item: NavItem) => {
      const active = activeHref === item.href;
      return <Link
        key={`${item.labelKey}-${item.href}`}
        href={item.href}
        prefetch
        aria-current={active ? 'page' : undefined}
        aria-label={collapsed ? t(item.labelKey) : undefined}
        onClick={onNavigate}
        className={`flex min-h-12 items-center rounded-xl border-s-4 px-4 py-2 font-semibold ${active ? 'border-brand-800 bg-brand-50 text-brand-900 dark:border-brand-400 dark:bg-white/10 dark:text-brand-100' : 'border-transparent text-ink hover:bg-surface-muted'}`}
      >
        <span className={collapsed ? 'sr-only' : undefined}>{t(item.labelKey)}</span>
        {collapsed && <span aria-hidden="true" className="mx-auto text-lg font-bold">{t(item.labelKey).charAt(0)}</span>}
      </Link>;
    })}
  </nav>;
}

function UserBlock({ displayName, role, collapsed = false, onNavigate }: {
  displayName: string; role: AppRole; collapsed?: boolean; onNavigate?: () => void;
}) {
  const t = useTranslations('navigation');
  const rt = useTranslations('roles');
  return <div className="space-y-2 border-t border-line pt-3">
    <div className={`flex items-center gap-2 px-2 ${collapsed ? 'justify-center' : ''}`}>
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-base font-bold text-brand-900 dark:bg-white/10 dark:text-brand-100">{displayNameInitials(displayName)}</span>
      <div className="min-w-0">
        <p className={`truncate font-semibold ${collapsed ? 'sr-only' : ''}`} title={displayName}>{t('welcome', { name: displayName })}</p>
        {!collapsed && <Badge>{rt(role)}</Badge>}
      </div>
    </div>
    <Link href="/profile" onClick={onNavigate} aria-label={collapsed ? t('myProfile') : undefined} className="flex min-h-12 items-center rounded-xl px-4 font-semibold hover:bg-surface-muted">
      <span className={collapsed ? 'sr-only' : undefined}>{t('myProfile')}</span>
      {collapsed && <span aria-hidden="true" className="mx-auto">◉</span>}
    </Link>
    <Link href="/change-password" onClick={onNavigate} aria-label={collapsed ? t('changePassword') : undefined} className="flex min-h-12 items-center rounded-xl px-4 font-semibold hover:bg-surface-muted">
      <span className={collapsed ? 'sr-only' : undefined}>{t('changePassword')}</span>
      {collapsed && <span aria-hidden="true" className="mx-auto">⚙</span>}
    </Link>
    <div className={`flex items-center gap-2 px-2 ${collapsed ? 'flex-col' : ''}`}>
      <ThemeToggle />
      <LanguageSwitcher />
      <LogoutButton />
    </div>
  </div>;
}

export function AppShell({ displayName, role, children, footer }: {
  displayName: string;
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
  const [openedForPath, setOpenedForPath] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const homeHref = roleHomePath(role);
  const brand = appName(locale);
  // Drawer is only open on the route where it was opened (closes on navigation).
  const isDrawerOpen = drawerOpen && openedForPath === pathname;

  // Restore the desktop sidebar preference after mount (cookie read on the
  // client avoids hydration mismatch; the server always renders expanded).
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const match = document.cookie.match(new RegExp(`(?:^|; )${SIDEBAR_COOKIE_NAME}=([^;]*)`));
      setCollapsed(parseSidebarCollapsed(match ? decodeURIComponent(match[1]) : null));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Drawer: Escape closes, Tab is trapped inside, focus moves in on open.
  useEffect(() => {
    if (!isDrawerOpen) return;
    const panel = drawerRef.current;
    panel?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setDrawerOpen(false); return; }
      if (event.key !== 'Tab' || !panel) return;
      const focusables = [...panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')];
      if (!focusables.length) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isDrawerOpen]);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${next ? 'collapsed' : 'expanded'}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
      return next;
    });
  }

  const sidebarContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col gap-4 p-4">
      <Link href={homeHref} onClick={() => setDrawerOpen(false)} className="flex min-h-12 items-center px-2 text-lg font-bold text-brand-900 dark:text-brand-100">
        {isCollapsed ? <span aria-hidden="true">WE</span> : brand}
        {isCollapsed && <span className="sr-only">{brand}</span>}
      </Link>
      <NavList role={role} activeHref={activeHref} collapsed={isCollapsed} onNavigate={() => setDrawerOpen(false)} />
      <div className="mt-auto space-y-2">
        <button
          type="button"
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? t('expandSidebar') : t('collapseSidebar')}
          onClick={toggleCollapsed}
          className="hidden min-h-12 w-full items-center justify-center rounded-xl border border-line font-semibold hover:bg-surface-muted lg:flex"
        >
          <span aria-hidden="true" className="inline-block rtl:-scale-x-100">{isCollapsed ? '»' : '«'}</span>
          {!isCollapsed && <span className="ms-2">{t('collapseSidebar')}</span>}
        </button>
        <UserBlock displayName={displayName} role={role} collapsed={isCollapsed} onNavigate={() => setDrawerOpen(false)} />
      </div>
    </div>
  );

  return <div className="min-h-screen bg-surface-muted lg:flex">
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 border-e border-line bg-surface transition-[width] duration-200 lg:block ${collapsed ? 'w-20' : 'w-64'}`}
      aria-label={t('primary')}
    >
      {sidebarContent(collapsed)}
    </aside>

    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-line bg-surface px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 lg:hidden">
        <Link href={homeHref} className="flex min-h-12 items-center font-bold text-brand-900 dark:text-brand-100">{brand}</Link>
        <button
          type="button"
          aria-expanded={isDrawerOpen}
          aria-controls="app-drawer"
          aria-label={isDrawerOpen ? t('closeMenu') : ct('openMenu')}
          onClick={() => { setOpenedForPath(pathname); setDrawerOpen((open) => !open || openedForPath !== pathname); }}
          className="flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-line text-xl font-bold"
        >
          <span aria-hidden="true">{isDrawerOpen ? '✕' : '☰'}</span>
        </button>
      </header>

      {isDrawerOpen && (
        <div id="app-drawer" className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('primary')}>
          <button type="button" aria-label={t('closeMenu')} className="absolute inset-0 bg-slate-950/50" onClick={() => setDrawerOpen(false)} />
          <div ref={drawerRef} className="absolute inset-y-0 start-0 w-72 max-w-[85vw] overflow-y-auto bg-surface shadow-pop">
            {sidebarContent(false)}
          </div>
        </div>
      )}

      <main id="main-content" className="mx-auto max-w-7xl p-4 sm:p-6">
        {children}
        {footer}
      </main>
    </div>
  </div>;
}
