import type { ReactNode } from 'react';
import { getLocale } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/language-switcher';
import { appName } from '@/config/app';
import { ThemeToggle } from '@/components/theme-toggle';

export default async function DisplayLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return <div className="min-h-screen bg-slate-950 text-white">
    <div className="absolute start-4 top-4 z-10 text-sm font-semibold text-white/70">{appName(locale)}</div>
    <div className="absolute end-4 top-4 z-10 flex items-center gap-2"><ThemeToggle /><LanguageSwitcher /></div>
    {children}
  </div>;
}
