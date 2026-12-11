import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { CreateStaffForm, StaffManagement } from '@/features/auth/components/ActionForms';
import { Link } from '@/i18n/navigation';
import { PageHeader } from '@/components/ui/page-header';

export default async function AdminPage() {
  await requireRole('admin');
  const t = await getTranslations('admin');
  const tn = await getTranslations('navigation');
  const tc = await getTranslations('classes');
  const tp = await getTranslations('planning');
  const supabase = await createClient();
  const admin = createAdminClient();
  const [{ data: profiles }, { data: classes }, { data: authUsers }] = await Promise.all([
    supabase.from('profiles').select('id,full_name,role,locale').in('role', ['admin','teacher','observer','supervisor']).order('full_name'),
    supabase.from('classes').select('id,name').order('name'),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);
  const emailById = new Map((authUsers?.users ?? []).map((user) => [user.id, user.email ?? '']));
  const users = (profiles ?? []).map((profile) => ({ ...profile, email: emailById.get(profile.id) ?? '' }));
  return <div className="space-y-6"><PageHeader title={t('title')} description={t('description')} />
    <Link href="/change-password" className="inline-flex min-h-12 items-center rounded-lg border bg-surface px-4 font-semibold">{tn('changePassword')}</Link>
    <div className="flex flex-wrap gap-3"><Link href="/admin/classes" className="inline-flex min-h-12 items-center rounded-lg border bg-surface px-4 font-semibold">{t('classes')}</Link><Link href="/admin/students" className="inline-flex min-h-12 items-center rounded-lg border bg-surface px-4 font-semibold">{tc('students')}</Link><Link href="/teacher/sessions" className="inline-flex min-h-12 items-center rounded-lg border bg-surface px-4 font-semibold">{tp('sessions')}</Link></div>
    <Card><CreateStaffForm /></Card><Card><StaffManagement users={users} classes={classes ?? []} /></Card>
  </div>;
}
