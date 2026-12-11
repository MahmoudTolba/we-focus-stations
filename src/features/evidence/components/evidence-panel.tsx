'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { createEvidenceAction } from '../actions';
import type { EvidenceItem } from '../types';

type Student = { id: string; code: string; display_name: string };

export function EvidencePanel({ sessionId, students, evidence, readOnly = false }: {
  sessionId: string; students: Student[]; evidence: EvidenceItem[]; readOnly?: boolean;
}) {
  const t = useTranslations('evidence'); const { showToast } = useToast(); const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    const data = new FormData(form);
    data.set('sessionId', sessionId);
    data.set('clientRequestId', requestId);
    setBusy(true);
    const result = await createEvidenceAction(data);
    setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'saved' : `errors.${result.error}`));
    if (result.ok) { setRequestId(crypto.randomUUID()); form.reset(); router.refresh(); }
  }

  return <div className="space-y-4">
    {!readOnly && <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-slate-200 p-4 md:grid-cols-2">
      <label className="space-y-1"><span>{t('kindLabel')}</span>
        <Select name="kind" required defaultValue="student_work">
          <option value="student_work">{t('kind.student_work')}</option>
          <option value="exit_ticket">{t('kind.exit_ticket')}</option>
          <option value="observation_record">{t('kind.observation_record')}</option>
        </Select>
      </label>
      <label className="space-y-1"><span>{t('student')}</span>
        <Select name="studentId" defaultValue="">
          <option value="">{t('none')}</option>
          {students.map((student) => <option key={student.id} value={student.id}>{student.code} · {student.display_name}</option>)}
        </Select>
      </label>
      <label className="space-y-1 md:col-span-2"><span>{t('file')}</span>
        <Input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
      </label>
      <label className="flex min-h-12 items-center gap-3 font-semibold md:col-span-2">
        <input name="noImprovement" type="checkbox" className="h-6 w-6 accent-teal-800" />
        {t('noImprovement')}
      </label>
      <label className="space-y-1 md:col-span-2"><span>{t('suggestedChanges')}</span>
        <textarea name="suggestedChanges" maxLength={2000} className="min-h-20 w-full rounded-xl border border-slate-300 p-3" />
      </label>
      <div><Button disabled={busy}>{busy ? t('saving') : t('save')}</Button></div>
    </form>}

    <div className="space-y-2">
      {evidence.map((item) => (
        <article key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3">
          <Badge>{t(`kind.${item.kind}`)}</Badge>
          {item.student_code && <span className="font-semibold">{item.student_code}</span>}
          {item.no_improvement && <Badge>{t('noImprovementBadge')}</Badge>}
          {item.signed_url && <a className="underline" href={item.signed_url} target="_blank" rel="noreferrer">{t('openFile')}</a>}
          <span className="text-sm text-slate-600">{item.created_at.slice(0, 10)}</span>
          {item.suggested_changes && <p className="w-full whitespace-pre-wrap"><strong>{t('suggestedChanges')}:</strong> {item.suggested_changes}</p>}
        </article>
      ))}
      {!evidence.length && <p className="text-slate-600">{t('noEvidence')}</p>}
    </div>
  </div>;
}
