import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { SessionDisplayBoard } from '@/features/lessons/components/session-display-board';
import { ROTATION_COLUMNS, SESSION_STATE_COLUMNS } from '@/features/lessons/timer';

export default async function SessionDisplayPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const teacher = await requireRole('teacher'); const supabase = await createClient();
  const { data: session } = await supabase.from('sessions').select('id,teacher_id,lesson_title,mode').eq('id', sessionId).eq('teacher_id', teacher.id).maybeSingle();
  if (!session) notFound();
  const [{ data: state }, { data: groups }, { data: rotations }] = await Promise.all([
    supabase.from('session_state').select(SESSION_STATE_COLUMNS).eq('session_id', sessionId).maybeSingle(),
    supabase.from('groups').select('id,name,display_order').eq('session_id', sessionId).order('display_order'),
    supabase.from('rotations').select(ROTATION_COLUMNS).eq('session_id', sessionId).order('round'),
  ]);
  return <SessionDisplayBoard sessionId={sessionId} title={session.lesson_title} mode={session.mode} initialState={state} initialRotations={rotations ?? []} groups={groups ?? []} />;
}
