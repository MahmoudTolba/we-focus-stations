'use client';

import { useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { nextThemeMode, parseThemeCookie, resolveTheme, THEME_COOKIE_NAME, themeCookieValue, type ThemeMode } from '@/lib/theme';

function SunIcon({ className = 'size-6' }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>;
}
function MoonIcon({ className = 'size-6' }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>;
}
function MonitorIcon({ className = 'size-6' }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></svg>;
}

function readCookieMode(): ThemeMode {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE_NAME}=([^;]*)`));
  return parseThemeCookie(match ? decodeURIComponent(match[1]) : null);
}

const subscribeNoop = () => () => {};
const getServerMode = (): ThemeMode => 'system';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('common');
  // Hydration-safe cookie read: server snapshot is always 'system', the
  // client snapshot reads the persisted cookie after hydration.
  const cookieMode = useSyncExternalStore(subscribeNoop, readCookieMode, getServerMode);
  const [override, setOverride] = useState<ThemeMode | null>(null);
  const mode = override ?? cookieMode;

  function cycle() {
    const next = nextThemeMode(mode);
    setOverride(next);
    document.cookie = themeCookieValue(next);
    const resolved = resolveTheme(next, window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }

  const modeLabel = mode === 'light' ? t('themeLight') : mode === 'dark' ? t('themeDark') : t('themeSystem');
  return <>
    <button
      type="button"
      data-testid="theme-toggle"
      onClick={cycle}
      aria-label={`${t('themeLabel')}: ${modeLabel}`}
      title={`${t('themeLabel')}: ${modeLabel}`}
      className={`flex items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:focus-visible:outline-brand-300 ${compact ? 'size-10 min-h-10 min-w-10' : 'min-h-12 min-w-12'}`}
    >
      {mode === 'light' ? <SunIcon className={compact ? 'size-5' : 'size-6'} /> : mode === 'dark' ? <MoonIcon className={compact ? 'size-5' : 'size-6'} /> : <MonitorIcon className={compact ? 'size-5' : 'size-6'} />}
    </button>
    <span aria-live="polite" className="sr-only">{`${t('themeLabel')}: ${modeLabel}`}</span>
  </>;
}
