import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { ChangePasswordForm } from '@/features/auth/components/ActionForms';
import { PageHeader } from '@/components/ui/page-header';

export default async function ChangePasswordPage() {
  await requireRole('admin', 'teacher', 'observer', 'supervisor');
  const t = await getTranslations('passwordChange');
  return <div className="space-y-5"><PageHeader title={t('title')} description={t('description')} /><ChangePasswordForm /></div>;
}
