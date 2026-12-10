import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/language-switcher';

export default function DisplayLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-slate-950 text-white"><div className="absolute end-4 top-4 z-10"><LanguageSwitcher /></div>{children}</div>;
}
