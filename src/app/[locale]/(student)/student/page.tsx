import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { StudentLiveSession } from '@/features/lessons/components/student-live-session';
import { PageHeader } from '@/components/ui/page-header';
import { ROTATION_COLUMNS, SESSION_STATE_COLUMNS } from '@/features/lessons/timer';

export default async function StudentPage({ searchParams }: { searchParams: Promise<{ sessionId?: string }> }) {
  const user = await requireRole('student');
  const t = await getTranslations('student');
  const supabase = await createClient();
  const params = await searchParams;
  let query = supabase.from('session_participants').select('session_id').eq('auth_user_id', user.id).order('created_at', { ascending: false }).limit(1);
  if (params.sessionId && /^[0-9a-f-]{36}$/i.test(params.sessionId)) query = query.eq('session_id', params.sessionId);
  const { data: participants } = await query;
  const sessionId = participants?.[0]?.session_id;
  if (!sessionId || !user.studentId) return <div className="space-y-5"><PageHeader title={t('title')} /><Card><p className="my-2">{t('noSession')}</p><Link href="/join" className="inline-flex min-h-12 items-center underline">{t('joinAnother')}</Link></Card></div>;

  const [{ data: student }, { data: membership }, { data: session }, { data: liveState }] = await Promise.all([
    supabase.from('students').select('code').eq('id', user.studentId).maybeSingle(),
    supabase.from('group_members').select('group_id').eq('session_id', sessionId).eq('student_id', user.studentId).maybeSingle(),
    supabase.from('sessions').select('lesson_title,mode').eq('id', sessionId).maybeSingle(),
    supabase.from('session_state').select(SESSION_STATE_COLUMNS).eq('session_id', sessionId).maybeSingle(),
  ]);
  const { data: group } = membership ? await supabase.from('groups').select('name').eq('id', membership.group_id).maybeSingle() : { data: null };
  const { data: rotations } = membership ? await supabase.from('rotations').select(ROTATION_COLUMNS).eq('session_id', sessionId).eq('group_id', membership.group_id).order('round') : { data: [] };
  return <div className="space-y-5"><PageHeader title={t('title')} description={t('description')} /><Card>
    <dl className="mt-6 grid gap-4 sm:grid-cols-3"><div className="rounded-xl bg-surface-muted p-4"><dt className="font-semibold">{t('code')}</dt><dd className="mt-2 text-2xl font-bold" dir="ltr">{student?.code ?? '—'}</dd></div><div className="rounded-xl bg-surface-muted p-4"><dt className="font-semibold">{t('group')}</dt><dd className="mt-2 text-2xl font-bold">{group?.name ?? '—'}</dd></div><div className="rounded-xl bg-surface-muted p-4"><dt className="font-semibold">{t('session')}</dt><dd className="mt-2 text-xl font-bold">{session?.lesson_title ?? '—'}</dd></div></dl></Card>
    <StudentLiveSession sessionId={sessionId} mode={session?.mode ?? 'stations'} groupId={membership?.group_id ?? null} initialState={liveState} initialRotations={rotations ?? []} authUserId={user.id} studentId={user.studentId} />
  </div>;
}
