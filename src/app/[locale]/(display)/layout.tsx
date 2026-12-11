import type { ReactNode } from 'react';
import { getLocale } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/language-switcher';
import { appName } from '@/config/app';

export default async function DisplayLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return <div className="min-h-screen bg-slate-950 text-white">
    <div className="absolute start-4 top-4 z-10 text-sm font-semibold text-white/70">{appName(locale)}</div>
    <div className="absolute end-4 top-4 z-10"><LanguageSwitcher /></div>
    {children}
  </div>;
}
