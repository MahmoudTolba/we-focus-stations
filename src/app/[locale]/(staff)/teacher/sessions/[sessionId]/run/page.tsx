import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { SessionRunPanel } from '@/features/lessons/components/session-run-panel';
import { ROTATION_COLUMNS, SESSION_STATE_COLUMNS } from '@/features/lessons/timer';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { PageHeader } from '@/components/ui/page-header';

export default async function SessionRunPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const teacher = await requireRole('teacher'); const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,teacher_id,lesson_title,mode,status,approved_at').eq('id', sessionId).eq('teacher_id', teacher.id).maybeSingle();
  if (!session) notFound();
  const [{ data: state }, { data: groups }, { data: rotations }, { data: members }] = await Promise.all([
    supabase.from('session_state').select(SESSION_STATE_COLUMNS).eq('session_id', sessionId).maybeSingle(),
    supabase.from('groups').select('id,name,display_order').eq('session_id', sessionId).order('display_order'),
    supabase.from('rotations').select(ROTATION_COLUMNS).eq('session_id', sessionId).order('round'),
    supabase.from('group_members').select('group_id').eq('session_id', sessionId),
  ]);
  const t = await getTranslations('timer');
  const pt = await getTranslations('planning');
  const ct = await getTranslations('common');
  return <main className="space-y-5"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: pt('sessions'), href: '/teacher/sessions' }, { label: session.lesson_title, href: `/teacher/sessions/${session.id}` }, { label: t('controlPanel') }]} /><PageHeader title={session.lesson_title} description={t('controlPanel')} actions={<Link className="inline-flex min-h-12 items-center rounded-xl border bg-surface px-4 font-semibold" href={`/display/${session.id}`}>{t('openDisplay')}</Link>} />
    <Card><SessionRunPanel sessionId={sessionId} mode={session.mode} sessionStatus={session.status} approved={!!session.approved_at} initialState={state} initialRotations={rotations ?? []} groups={(groups ?? []).map((group) => ({ ...group, memberCount: (members ?? []).filter((member) => member.group_id === group.id).length }))} /></Card>
    {session.approved_at && <p className="text-warning-700">{t('approvedLocked')}</p>}
  </main>;
}
