import type { ReactNode } from 'react';
import { requireRole } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { AppFooter } from '@/components/ui/app-footer';

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const user = await requireRole('admin', 'teacher', 'observer', 'supervisor');
  return <AppShell fullName={user.fullName} role={user.role} footer={<AppFooter />}>{children}</AppShell>;
}
