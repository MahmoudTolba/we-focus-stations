import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Link } from '@/i18n/navigation';
import { getSessionReportData } from '@/features/kpi/queries';
import { SessionReport } from '@/features/kpi/components/session-report';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { displayNameFor } from '@/lib/auth/display-name';

export default async function TeacherSessionReportPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireRole('teacher', 'admin');
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,teacher_id').eq('id', sessionId).maybeSingle();
  if (!session || (user.role === 'teacher' && session.teacher_id !== user.id)) notFound();
  const data = await getSessionReportData(sessionId);
  if (!data) notFound();
  const t = await getTranslations('kpi');
  const pt = await getTranslations('planning');
  const ct = await getTranslations('common');
  const viewerName = displayNameFor({ fullName: user.fullName, email: user.email }, ct('userFallback'));
  return <main className="space-y-5">
    <Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: pt('sessions'), href: '/teacher/sessions' }, { label: data.session.lesson_title, href: `/teacher/sessions/${sessionId}` }, { label: t('reportTitle') }]} />
    <SessionReport data={data} viewerName={viewerName} />
    <Link className="underline" href={`/teacher/sessions/${sessionId}`}>{t('backToSession')}</Link>
  </main>;
}
