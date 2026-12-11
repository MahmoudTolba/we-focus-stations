import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { getManageableClasses } from '@/features/students/queries';
import { ClassForm } from '@/features/students/components/class-form';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { ClassEditForm } from '@/features/students/components/management-forms';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { PageHeader } from '@/components/ui/page-header';

export default async function AdminClassesPage() {
  await requireRole('admin'); const { data: classes } = await getManageableClasses(); const t = await getTranslations('classes');
  const ct = await getTranslations('common');
  const rt = await getTranslations('roles');
  return <div className="space-y-5"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: rt('admin'), href: '/admin' }, { label: t('classes') }]} /><PageHeader title={t('classes')} /><Card><ClassForm /></Card>{classes?.map((item) => <Card key={item.id} className="space-y-3"><ClassEditForm item={item} /><Link className="underline" href={`/admin/students?classId=${item.id}`}>{t('manageStudents')}</Link></Card>)}</div>;
}
