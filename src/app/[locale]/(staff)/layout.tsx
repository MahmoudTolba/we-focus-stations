import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { displayNameFor } from '@/lib/auth/display-name';
import { AppShell } from '@/components/app-shell';
import { AppFooter } from '@/components/ui/app-footer';

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const user = await requireRole('admin', 'teacher', 'observer', 'supervisor');
  const ct = await getTranslations('common');
  const displayName = displayNameFor({ fullName: user.fullName, email: user.email }, ct('userFallback'));
  return <AppShell displayName={displayName} role={user.role} footer={<AppFooter />}>{children}</AppShell>;
}
