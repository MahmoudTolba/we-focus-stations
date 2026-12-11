import type { ReactNode } from 'react';
import { AppFooter } from '@/components/ui/app-footer';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen">
    {children}
    <div className="mx-auto w-full max-w-6xl px-5 sm:px-8"><AppFooter /></div>
  </div>;
}
