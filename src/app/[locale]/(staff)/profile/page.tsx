import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ProfileForm } from '@/features/auth/components/ProfileForm';

export default async function ProfilePage() {
  const user = await requireRole('admin', 'teacher', 'observer', 'supervisor');
  const t = await getTranslations('profile');
  return <div className="space-y-5">
    <PageHeader title={t('title')} description={t('description')} />
    <Card><ProfileForm initialFullName={user.fullName ?? ''} /></Card>
  </div>;
}
