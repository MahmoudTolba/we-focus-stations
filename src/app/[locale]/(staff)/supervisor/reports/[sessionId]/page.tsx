import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Link } from '@/i18n/navigation';
import { getSessionReportData } from '@/features/kpi/queries';
import { SessionReport } from '@/features/kpi/components/session-report';
import { ApprovalPanel } from '@/features/reports/components/approval-panel';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { displayNameFor } from '@/lib/auth/display-name';

export default async function SupervisorSessionReportPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireRole('supervisor');
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,class_id').eq('id', sessionId).maybeSingle();
  if (!session) notFound();
  const { data: assignment } = await supabase.from('class_assignments')
    .select('profile_id').eq('profile_id', user.id).eq('class_id', session.class_id).eq('role', 'supervisor').maybeSingle();
  if (!assignment) notFound();
  const data = await getSessionReportData(sessionId);
  if (!data) notFound();
  const t = await getTranslations('kpi');
  const st = await getTranslations('supervisor');
  const ct = await getTranslations('common');
  const viewerName = displayNameFor({ fullName: user.fullName, email: user.email }, ct('userFallback'));
  return <main className="space-y-5">
    <Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: st('title'), href: '/supervisor' }, { label: data.session.lesson_title }]} />
    <SessionReport data={data} viewerName={viewerName} />
    <ApprovalPanel sessionId={sessionId} approved={data.session.approved_at != null} assessmentId={data.assessmentId} students={data.rosterCodes} />
    <Link className="underline" href="/supervisor">{t('backToSupervisor')}</Link>
  </main>;
}
