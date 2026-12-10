import type { ReactNode } from 'react';

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-slate-50"><header className="border-b bg-white px-6 py-4 font-bold">WE Focus Stations · Staff</header><main className="mx-auto max-w-7xl p-6">{children}</main></div>;
}
