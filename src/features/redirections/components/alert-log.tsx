'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { createRedirectionAction } from '../actions';
import { classifyAlert, summarizeAlerts, type AlertBucket } from '../classification';
import type { RedirectionItem } from '../types';

type Student = { id: string; code: string; display_name: string };

function nowTimeValue() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function AlertLog({ sessionId, students, alerts, readOnly = false }: {
  sessionId: string; students: Student[]; alerts: RedirectionItem[]; readOnly?: boolean;
}) {
  const t = useTranslations('redirections'); const { showToast } = useToast(); const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [isGroup, setIsGroup] = useState(false);
  const requestId = useRef('');

  const summary = useMemo(() => summarizeAlerts(alerts), [alerts]);
  const bucketLabel = (bucket: AlertBucket) => t(bucket === 'counted' ? 'counted' : bucket === 'group' ? 'groupAlerts' : bucket === 'excluded' ? 'excludedAlerts' : 'outsideAlerts');

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    const fields = new FormData(form);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    const excludedRaw = String(fields.get('excludedType') ?? '');
    setBusy(true);
    const result = await createRedirectionAction({
      sessionId,
      clientRequestId: requestId.current,
      atTime: String(fields.get('atTime') ?? ''),
      isGroup: String(fields.get('isGroup') ?? '') === 'true',
      studentId: String(fields.get('isGroup') ?? '') === 'true' ? null : String(fields.get('studentId') ?? '') || null,
      station: String(fields.get('station') ?? '') || null,
      reason: fields.get('reason'),
      excludedType: excludedRaw || null,
    });
    setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'saved' : `errors.${result.error}`));
    if (result.ok) { requestId.current = ''; form.reset(); setIsGroup(false); router.refresh(); }
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2" aria-live="polite">
      <Badge>{t('counted')}: {summary.counted}</Badge>
      <Badge>{t('groupAlerts')}: {summary.group}</Badge>
      <Badge>{t('excludedAlerts')}: {summary.excluded}</Badge>
      <Badge>{t('outsideAlerts')}: {summary.outside}</Badge>
    </div>

    {!readOnly && <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-slate-200 p-4 md:grid-cols-2">
      <label className="space-y-1"><span>{t('atTime')}</span><Input name="atTime" type="time" defaultValue={nowTimeValue()} required dir="ltr" /></label>
      <label className="space-y-1"><span>{t('alertKind')}</span>
        <Select name="isGroup" value={isGroup ? 'true' : 'false'} onChange={(event) => setIsGroup(event.target.value === 'true')}>
          <option value="false">{t('individual')}</option>
          <option value="true">{t('group')}</option>
        </Select>
      </label>
      <label className="space-y-1"><span>{t('student')}</span>
        <Select name="studentId" disabled={isGroup} required={!isGroup}>
          <option value="">{t('chooseStudent')}</option>
          {students.map((student) => <option key={student.id} value={student.id}>{student.code} · {student.display_name}</option>)}
        </Select>
      </label>
      <label className="space-y-1"><span>{t('station')}</span>
        <Select name="station" defaultValue="">
          <option value="">{t('none')}</option>
          <option value="digital">{t('stationDigital')}</option>
          <option value="movement">{t('stationMovement')}</option>
          <option value="writing">{t('stationWriting')}</option>
        </Select>
      </label>
      <label className="space-y-1 md:col-span-2"><span>{t('reason')}</span>
        <textarea name="reason" required maxLength={1000} className="min-h-20 w-full rounded-xl border border-slate-300 p-3" />
      </label>
      <label className="space-y-1"><span>{t('excludedType')}</span>
        <Select name="excludedType" defaultValue="">
          <option value="">{t('none')}</option>
          <option value="content_explanation">{t('excludedContent')}</option>
          <option value="transition_signal">{t('excludedTransition')}</option>
        </Select>
      </label>
      <div className="flex items-end"><Button disabled={busy}>{busy ? t('saving') : t('save')}</Button></div>
    </form>}

    <div className="space-y-2">
      {alerts.map((alert) => (
        <article key={alert.id} className="rounded-xl border border-slate-200 p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span dir="ltr">{alert.at_time.slice(0, 8)}</span>
            <span>{alert.is_group ? t('group') : `${t('student')}: ${alert.student_code ?? '—'}`}</span>
            {alert.station && <span>· {t(alert.station === 'digital' ? 'stationDigital' : alert.station === 'movement' ? 'stationMovement' : 'stationWriting')}</span>}
            <Badge>{bucketLabel(classifyAlert(alert))}</Badge>
            {alert.excluded_type && <Badge>{alert.excluded_type === 'content_explanation' ? t('excludedContent') : t('excludedTransition')}</Badge>}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{alert.reason}</p>
        </article>
      ))}
      {!alerts.length && <p className="text-slate-600">{t('noAlerts')}</p>}
    </div>
  </div>;
}
