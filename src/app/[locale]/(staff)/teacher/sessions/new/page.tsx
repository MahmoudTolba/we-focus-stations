import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { SessionForm } from '@/features/lessons/components/session-form';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { PageHeader } from '@/components/ui/page-header';
import { displayNameFor } from '@/lib/auth/display-name';

export default async function NewSessionPage() {
  const user = await requireRole('teacher', 'admin'); const supabase = await createClient(); const t = await getTranslations('planning');
  const [{ data: classes }, { data: teachers }] = await Promise.all([
    supabase.from('classes').select('id,name').order('name'),
    user.role === 'admin' ? supabase.from('profiles').select('id,full_name').eq('role', 'teacher').order('full_name') : Promise.resolve({ data: [{ id: user.id, full_name: user.fullName }], error: null }),
  ]);
  const defaultTeacherId = user.role === 'admin' ? teachers?.[0]?.id ?? '' : user.id;
  const ct = await getTranslations('common');
  const teacherOptions = (teachers ?? []).map((teacher) => ({
    id: teacher.id,
    full_name: displayNameFor({ fullName: teacher.full_name, email: teacher.id === user.id ? user.email : null }, ct('userFallback')),
  }));
  return <div className="space-y-4"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: t('sessions'), href: '/teacher/sessions' }, { label: t('newSession') }]} /><PageHeader title={t('newSession')} /><Card><SessionForm classes={classes ?? []} teachers={teacherOptions} teacherId={defaultTeacherId} canChooseTeacher={user.role === 'admin'} /></Card></div>;
}
