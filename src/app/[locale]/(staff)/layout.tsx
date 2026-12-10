import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { RoleNavigation } from '@/components/role-navigation';
import { requireRole } from '@/lib/auth';

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const user = await requireRole('admin', 'teacher', 'observer', 'supervisor');
  const t = await getTranslations('roles');
  return <div className="min-h-screen bg-slate-50"><RoleNavigation title={`${t(user.role)} · WE Focus Stations`} /><main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main></div>;
}
