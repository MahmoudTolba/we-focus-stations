'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { appName, APP_VERSION } from '@/config/app';
import { ThemeToggle } from '@/components/theme-toggle';
import { activeNavHref, parseSidebarCollapsed, roleNavItems, SIDEBAR_COOKIE_NAME, type NavIconKey, type NavItem, type NavSectionKey } from '@/config/navigation';
import { roleHomePath, type AppRole } from '@/lib/auth/authorization';
import { displayNameInitials } from '@/lib/auth/display-name';

function NavIcon({ icon }: { icon: NavIconKey }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (icon) {
    case 'dashboard':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></svg>;
    case 'classes':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></svg>;
    case 'students':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 15.2c2.2.4 3.9 2 4.5 4.3" /></svg>;
    case 'sessions':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
    case 'reports':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><path d="M6 20v-6M12 20V6M18 20v-9" /><path d="M3 20h18" /></svg>;
    case 'exports':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><path d="M12 3v12m0 0 4-4m-4 4-4-4" /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>;
    case 'users':
      return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" /></svg>;
  }
}

const SECTION_ORDER: NavSectionKey[] = ['main', 'manage', 'insights'];

function NavList({ role, activeHref, collapsed = false, onNavigate }: {
  role: AppRole; activeHref: string | null; collapsed?: boolean; onNavigate?: () => void;
}) {
  const t = useTranslations('navigation');
  const items = roleNavItems(role);
  return <nav aria-label={t('primary')} className="flex flex-col gap-1">
    {SECTION_ORDER.map((section) => {
      const sectionItems = items.filter((item) => item.section === section);
      if (!sectionItems.length) return null;
      return <div key={section} className="flex flex-col gap-1">
        <p className={`px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-muted ${collapsed ? 'sr-only' : ''}`}>{t(`section${section[0].toUpperCase()}${section.slice(1)}` as 'sectionMain')}</p>
        {sectionItems.map((item: NavItem) => {
          const active = activeHref === item.href;
          return <Link
            key={`${item.labelKey}-${item.href}`}
            href={item.href}
            prefetch
            aria-current={active ? 'page' : undefined}
            aria-label={collapsed ? t(item.labelKey) : undefined}
            title={collapsed ? t(item.labelKey) : undefined}
            onClick={onNavigate}
            className={`flex min-h-11 items-center gap-3 rounded-xl border-s-4 px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${collapsed ? 'justify-center border-s-transparent px-0' : ''} ${active ? 'border-brand-700 bg-brand-50 text-brand-900 dark:border-brand-400 dark:bg-white/10 dark:text-brand-100' : 'border-transparent text-ink hover:bg-surface-muted'}`}
          >
            <NavIcon icon={item.icon} />
            <span className={collapsed ? 'sr-only' : 'whitespace-nowrap'}>{t(item.labelKey)}</span>
          </Link>;
        })}
      </div>;
    })}
  </nav>;
}

function UserCard({ displayName, nameMissing, role, collapsed = false, onNavigate }: {
  displayName: string; nameMissing?: boolean; role: AppRole; collapsed?: boolean; onNavigate?: () => void;
}) {
  const t = useTranslations('navigation');
  const rt = useTranslations('roles');
  const pathname = usePathname();
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openedForPath, setOpenedForPath] = useState<string | null>(null);
  const isOpen = menuOpen && openedForPath === pathname;

  function closeMenu(returnFocus = false) {
    setMenuOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const menuItemClass = 'flex min-h-11 w-full items-center rounded-xl px-3 text-start font-semibold whitespace-nowrap hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand-700';
  return <div className="relative">
    <button
      ref={buttonRef}
      type="button"
      aria-haspopup="menu"
      aria-expanded={isOpen}
      aria-controls={menuId}
      title={collapsed ? `${displayName} · ${rt(role)}` : undefined}
      onClick={() => { setOpenedForPath(pathname); setMenuOpen((open) => !open || openedForPath !== pathname); }}
      className={`flex w-full items-center gap-3 rounded-2xl border border-line bg-surface-muted p-2 text-start hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:hover:bg-white/10 ${collapsed ? 'justify-center px-0' : ''}`}
    >
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-base font-bold text-brand-900 dark:bg-white/10 dark:text-brand-100">{displayNameInitials(displayName)}</span>
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-muted">{t('welcome')}</span>
          <span className="block text-lg font-semibold leading-snug line-clamp-2" title={displayName}>{displayName}</span>
          <Badge>{rt(role)}</Badge>
        </span>
      )}
      <span aria-hidden="true" className={`text-muted ${collapsed ? 'sr-only' : ''}`}>▾</span>
    </button>
    {nameMissing && !collapsed && (
      <Link href="/profile" onClick={onNavigate} className="mt-1 inline-flex min-h-11 items-center ps-14 text-sm font-semibold text-brand-800 underline underline-offset-4 dark:text-brand-300">{t('addYourName')}</Link>
    )}
    {isOpen && (
      <>
        <button type="button" aria-label={t('closeMenu')} className="fixed inset-0 z-40 cursor-default" onClick={() => closeMenu()} />
        <div
          id={menuId}
          role="menu"
          aria-label={t('userMenu')}
          className={`absolute z-50 min-w-52 rounded-2xl border border-line bg-surface p-2 shadow-pop ${collapsed ? 'start-full top-0 ms-2' : 'start-0 top-full mt-2 w-full'}`}
        >
          <Link role="menuitem" href="/profile" onClick={() => { closeMenu(); onNavigate?.(); }} className={menuItemClass}>{t('myProfile')}</Link>
          <Link role="menuitem" href="/change-password" onClick={() => { closeMenu(); onNavigate?.(); }} className={menuItemClass}>{t('changePassword')}</Link>
          <div role="menuitem" className="pt-1 [&>button]:w-full [&>button]:justify-start [&>button]:text-danger-700 [&>button]:hover:bg-danger-50">
            <LogoutButton />
          </div>
        </div>
      </>
    )}
  </div>;
}

function FooterToolbar({ collapsed = false, variant = 'sidebar' }: { collapsed?: boolean; variant?: 'sidebar' | 'drawer' }) {
  const ct = useTranslations('common');
  return <div className="border-t border-line pt-3">
    <div className={`flex gap-2 ${collapsed ? 'flex-col items-center' : 'items-center'}`}>
      <ThemeToggle compact />
      <LanguageSwitcher compact />
      <Link
        href="/changelog"
        aria-label={ct('changelog')}
        title={ct('changelog')}
        className="grid size-10 min-h-10 min-w-10 place-items-center rounded-xl border border-line bg-surface text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>
      </Link>
    </div>
    <p className="mt-2 text-center text-xs text-muted" dir="ltr">v{APP_VERSION}</p>
    {variant === 'drawer' && (
      <div className="mt-2 [&>button]:w-full">
        <LogoutButton className="w-full" />
      </div>
    )}
  </div>;
}

export function AppShell({ displayName, nameMissing = false, role, children, footer }: {
  displayName: string;
  nameMissing?: boolean;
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
  const isDrawerOpen = drawerOpen && openedForPath === pathname;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const match = document.cookie.match(new RegExp(`(?:^|; )${SIDEBAR_COOKIE_NAME}=([^;]*)`));
      setCollapsed(parseSidebarCollapsed(match ? decodeURIComponent(match[1]) : null));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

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

  const sidebarContent = (isCollapsed: boolean, variant: 'sidebar' | 'drawer') => (
    <div className="flex h-full flex-col gap-2 overflow-y-auto p-4">
      <div className={`flex items-center gap-2 ${isCollapsed ? 'flex-col' : 'justify-between'}`}>
        <Link href={homeHref} onClick={() => setDrawerOpen(false)} className="flex min-h-11 items-center gap-2" aria-label={brand}>
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-800 text-sm font-bold text-white">WE</span>
          {!isCollapsed && <span className="whitespace-nowrap font-bold text-brand-900 dark:text-brand-100">{brand}</span>}
          {isCollapsed && <span className="sr-only">{brand}</span>}
        </Link>
        {variant === 'sidebar' && (
          <button
            type="button"
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? t('expandSidebar') : t('collapseSidebar')}
            title={isCollapsed ? t('expandSidebar') : t('collapseSidebar')}
            onClick={toggleCollapsed}
            className="hidden size-10 min-h-10 min-w-10 shrink-0 place-items-center rounded-xl border border-line font-bold hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand-700 lg:grid"
          >
            <span aria-hidden="true" className="inline-block rtl:-scale-x-100">{isCollapsed ? '»' : '«'}</span>
          </button>
        )}
      </div>

      <UserCard displayName={displayName} nameMissing={nameMissing} role={role} collapsed={isCollapsed} onNavigate={() => setDrawerOpen(false)} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <NavList role={role} activeHref={activeHref} collapsed={isCollapsed} onNavigate={() => setDrawerOpen(false)} />
      </div>

      <div className="mt-auto shrink-0">
        <FooterToolbar collapsed={isCollapsed} variant={variant} />
      </div>
    </div>
  );

  return <div className="min-h-screen bg-surface-muted lg:flex">
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 border-e border-line bg-surface transition-[width] duration-200 lg:block ${collapsed ? 'w-[72px]' : 'w-[272px]'}`}
      aria-label={t('primary')}
    >
      {sidebarContent(collapsed, 'sidebar')}
    </aside>

    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-line bg-surface px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 lg:hidden">
        <button
          type="button"
          aria-expanded={isDrawerOpen}
          aria-controls="app-drawer"
          aria-label={isDrawerOpen ? t('closeMenu') : ct('openMenu')}
          onClick={() => { setOpenedForPath(pathname); setDrawerOpen((open) => !open || openedForPath !== pathname); }}
          className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl border border-line text-xl font-bold"
        >
          <span aria-hidden="true">{isDrawerOpen ? '✕' : '☰'}</span>
        </button>
        <Link href={homeHref} className="flex min-h-12 min-w-0 flex-1 items-center gap-2">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-800 text-sm font-bold text-white">WE</span>
          <span className="truncate font-bold text-brand-900 dark:text-brand-100">{brand}</span>
        </Link>
        <Link href="/profile" aria-label={t('myProfile')} className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-900 dark:bg-white/10 dark:text-brand-100">
          <span aria-hidden="true">{displayNameInitials(displayName)}</span>
        </Link>
      </header>

      {isDrawerOpen && (
        <div id="app-drawer" className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('primary')}>
          <button type="button" aria-label={t('closeMenu')} className="absolute inset-0 bg-slate-950/50" onClick={() => setDrawerOpen(false)} />
          <div ref={drawerRef} className="absolute inset-y-0 start-0 w-[272px] max-w-[85vw] overflow-y-auto bg-surface py-[env(safe-area-inset-top)] shadow-pop">
            {sidebarContent(false, 'drawer')}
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
