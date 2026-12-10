import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { SessionRunPanel } from '@/features/lessons/components/session-run-panel';

export default async function SessionRunPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const teacher = await requireRole('teacher'); const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,teacher_id,lesson_title,mode,status,approved_at').eq('id', sessionId).eq('teacher_id', teacher.id).maybeSingle();
  if (!session) notFound();
  const [{ data: state }, { data: groups }, { data: rotations }, { data: members }] = await Promise.all([
    supabase.from('session_state').select('*').eq('session_id', sessionId).maybeSingle(),
    supabase.from('groups').select('id,name,display_order').eq('session_id', sessionId).order('display_order'),
    supabase.from('rotations').select('*').eq('session_id', sessionId).order('round'),
    supabase.from('group_members').select('group_id').eq('session_id', sessionId),
  ]);
  const t = await getTranslations('timer');
  return <main className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-slate-600">{t('controlPanel')}</p><h1 className="text-3xl font-bold">{session.lesson_title}</h1></div><Link className="min-h-12 content-center rounded-xl border bg-white px-4 font-semibold" href={`/display/${session.id}`}>{t('openDisplay')}</Link></div>
    <Card><SessionRunPanel sessionId={sessionId} mode={session.mode} sessionStatus={session.status} approved={!!session.approved_at} initialState={state} initialRotations={rotations ?? []} groups={(groups ?? []).map((group) => ({ ...group, memberCount: (members ?? []).filter((member) => member.group_id === group.id).length }))} /></Card>
    {session.approved_at && <p className="text-amber-800">{t('approvedLocked')}</p>}
  </main>;
}
