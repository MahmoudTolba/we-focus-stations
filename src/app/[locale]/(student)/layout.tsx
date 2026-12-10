import type { ReactNode } from 'react';
import { requireRole } from '@/lib/auth';
import { RoleNavigation } from '@/components/role-navigation';

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireRole('student');
  return <div className="min-h-screen bg-slate-50"><RoleNavigation title="WE Focus Stations" /><main className="mx-auto max-w-4xl p-4 sm:p-6">{children}</main></div>;
}
