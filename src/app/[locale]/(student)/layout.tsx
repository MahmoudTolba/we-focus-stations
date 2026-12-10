import type { ReactNode } from 'react';

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-slate-50"><header className="border-b bg-white px-6 py-4 font-bold">WE Focus Stations</header><main className="mx-auto max-w-4xl p-6">{children}</main></div>;
}
