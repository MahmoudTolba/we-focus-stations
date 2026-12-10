import type { ReactNode } from 'react';

export default function DisplayLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-slate-950 text-white">{children}</div>;
}
