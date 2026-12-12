'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { createClient } from '@/lib/supabase/browser';

type LatestEventClient = {
  from(table: 'student_join_events'): {
    select(columns: string): {
      eq(column: string, value: string): {
        eq(column: string, value: string): {
          order(column: string, options: { ascending: boolean }): {
            limit(count: number): Promise<{ data: { event_type: string }[] | null }>;
          };
        };
      };
    };
  };
};

/**
 * Detects when this device's student link was taken over by another device
 * (profiles.student_id cleared by a rejoin elsewhere) or reset by the
 * teacher, and shows a calm localized explanation instead of stale content.
 */
export function StudentConnectionGuard({ authUserId, studentId, sessionId }: {
  authUserId: string;
  studentId: string;
  sessionId: string;
}) {
  const t = useTranslations('student');
  const [ended, setEnded] = useState<'reset' | 'replaced' | null>(null);

  useEffect(() => {
    if (ended) return;
    const supabase = createClient();
    let disposed = false;
    const check = async () => {
      const { data } = await supabase.from('profiles').select('student_id').eq('id', authUserId).maybeSingle();
      if (disposed || !data || data.student_id !== null) return;
      const client = supabase as unknown as LatestEventClient;
      const { data: events } = await client
        .from('student_join_events')
        .select('event_type')
        .eq('session_id', sessionId)
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
        .limit(1);
      if (!disposed) setEnded(events?.[0]?.event_type === 'reset' ? 'reset' : 'replaced');
    };
    void check();
    const id = window.setInterval(() => void check(), 8_000);
    return () => {
      disposed = true;
      window.clearInterval(id);
    };
  }, [authUserId, studentId, sessionId, ended]);

  if (!ended) return null;
  return (
    <Card>
      <p className="my-2 font-semibold" role="alert">
        {ended === 'reset' ? t('connectionReset') : t('deviceReplaced')}
      </p>
      <Link className="inline-flex min-h-12 items-center underline" href="/join">{t('joinAnother')}</Link>
    </Card>
  );
}
