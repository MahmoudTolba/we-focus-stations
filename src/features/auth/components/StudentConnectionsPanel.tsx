'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Card } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { clearJoinLockAction, resetStudentConnectionAction } from '../actions';
import type { StudentConnectionRow } from '../queries';

export function StudentConnectionsPanel({ sessionId, rows }: { sessionId: string; rows: StudentConnectionRow[] }) {
  const locale = useLocale();
  const t = useTranslations('join');
  const { showToast } = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

  async function act(kind: 'reset' | 'clear', code: string) {
    setBusy(`${kind}:${code}`);
    const result = kind === 'reset'
      ? await resetStudentConnectionAction({ locale, sessionId, studentCode: code })
      : await clearJoinLockAction({ locale, sessionId, studentCode: code });
    setBusy(null);
    showToast(
      result.ok ? 'success' : 'error',
      result.ok ? t(kind === 'reset' ? 'resetDone' : 'lockCleared') : t('unexpected'),
    );
    if (result.ok) router.refresh();
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('connectionsTitle')}</h2>
      <p className="text-sm text-muted">{t('connectionsDescription')}</p>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.studentId} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
            <span className="font-semibold" dir="ltr">{row.code}</span>
            <span>{row.displayName}</span>
            <Badge tone={row.linked ? 'success' : 'neutral'}>{row.linked ? t('connected') : t('notConnected')}</Badge>
            <span className="text-sm text-muted">
              {row.lastJoinAt ? `${t('lastJoined')}: ${formatTime(row.lastJoinAt)}` : t('neverJoined')}
            </span>
            <span className="text-sm text-muted">{t('rejoins')}: {row.rejoinCount}</span>
            {row.failedAttempts > 0 && (
              <span className="text-sm font-semibold text-danger-700">
                {t('failedAttempts')}: {row.failedAttempts}
              </span>
            )}
            <span className="ms-auto flex gap-2">
              {row.failedAttempts > 0 && (
                <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void act('clear', row.code)}>
                  {t('clearLock')}
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                disabled={busy !== null || (!row.linked && row.failedAttempts === 0)}
                onClick={() => void act('reset', row.code)}
              >
                {t('resetConnection')}
              </Button>
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
