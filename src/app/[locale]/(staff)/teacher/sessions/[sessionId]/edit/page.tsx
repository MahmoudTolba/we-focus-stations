import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { SessionForm } from '@/features/lessons/components/session-form';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { PageHeader } from '@/components/ui/page-header';
import { displayNameFor } from '@/lib/auth/display-name';

export default async function EditSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireRole('teacher','admin'); const { sessionId } = await params; const supabase = await createClient();
  const [{ data: session }, { data: classes }] = await Promise.all([
    supabase.from('sessions').select('id,class_id,teacher_id,lesson_title,session_date,start_time,end_time,measurement_type,mode,status,approved_at').eq('id', sessionId).maybeSingle(),
    supabase.from('classes').select('id,name').order('name'),
  ]);
  if (!session || (user.role === 'teacher' && session.teacher_id !== user.id) || !['draft','ready'].includes(session.status) || session.approved_at) notFound();
  const { data: teachers } = await supabase.from('profiles').select('id,full_name').eq('role','teacher').order('full_name'); const t = await getTranslations('planning');
  const ct2 = await getTranslations('common');
  const teacherOptions = (teachers ?? []).map((teacher) => ({ id: teacher.id, full_name: displayNameFor({ fullName: teacher.full_name }, ct2('userFallback')) }));
  const ct = await getTranslations('common');
  return <div className="space-y-4"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: t('sessions'), href: '/teacher/sessions' }, { label: session.lesson_title, href: `/teacher/sessions/${session.id}` }, { label: t('editSession') }]} /><PageHeader title={t('editSession')} description={session.lesson_title} /><Card><SessionForm classes={classes ?? []} teachers={teacherOptions} teacherId={session.teacher_id} canChooseTeacher={user.role === 'admin'} initial={{ id: session.id, lessonTitle: session.lesson_title, sessionDate: session.session_date, classId: session.class_id, teacherId: session.teacher_id, measurementType: session.measurement_type, mode: session.mode, startTime: session.start_time.slice(0,5), endTime: session.end_time.slice(0,5) }} /></Card></div>;
}
