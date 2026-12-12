'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { approveSessionAction, correctScoreAction } from '../actions';
import { validateScoreCorrection } from '../approval';

export function ApprovalPanel({ sessionId, approved, assessmentId, students }: {
  sessionId: string;
  approved: boolean;
  assessmentId: string | null;
  students: { studentId: string; code: string }[];
}) {
  const t = useTranslations('reports'); const { showToast } = useToast(); const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function submitApproval(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    const fields = new FormData(form);
    // FormData(form) excludes the clicked submit button; read its value from
    // the submitter instead (approve/reject share name="decision").
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const decision = submitter instanceof HTMLButtonElement ? submitter.value : '';
    setBusy(true);
    const result = await approveSessionAction({
      sessionId,
      decision,
      note: String(fields.get('note') ?? '') || null,
    });
    setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'decisionSaved' : `errors.${result.error}`));
    if (result.ok) router.refresh();
  }

  async function submitCorrection(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    const fields = new FormData(form);
    const score = Number(fields.get('score'));
    const reason = String(fields.get('reason') ?? '');
    const validation = validateScoreCorrection({ score, reason });
    if (!validation.ok) { showToast('error', t(`errors.${validation.error}`)); return; }
    if (!assessmentId) return;
    setBusy(true);
    const result = await correctScoreAction({
      assessmentId,
      studentId: fields.get('studentId'),
      score,
      reason,
    });
    setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'correctionSaved' : `errors.${result.error}`));
    if (result.ok) { form.reset(); router.refresh(); }
  }

  if (!approved) {
    return <form onSubmit={submitApproval} className="space-y-3 rounded-2xl border border-line p-4">
      <label className="block space-y-1"><span>{t('approvalNote')}</span>
        <Input name="note" maxLength={1000} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approved" disabled={busy}>{t('approve')}</Button>
        <Button type="submit" name="decision" value="rejected" variant="secondary" disabled={busy}>{t('reject')}</Button>
      </div>
    </form>;
  }

  return <form noValidate onSubmit={submitCorrection} className="grid gap-3 rounded-2xl border border-line p-4 md:grid-cols-2">
    <p className="font-semibold md:col-span-2">{t('approvedStatus')}</p>
    <label className="space-y-1"><span>{t('correctionStudent')}</span>
      <Select name="studentId" required defaultValue="">
        <option value="">{t('chooseStudent')}</option>
        {students.map((student) => <option key={student.studentId} value={student.studentId}>{student.code}</option>)}
      </Select>
    </label>
    <label className="space-y-1"><span>{t('correctionScore')}</span>
      <Input name="score" type="number" min="0" max="10" step="0.5" required />
    </label>
    <label className="space-y-1 md:col-span-2"><span>{t('correctionReason')}</span>
      <textarea name="reason" required minLength={3} maxLength={1000} className="min-h-20 w-full rounded-xl border border-line p-3" />
    </label>
    <div><Button disabled={busy || !assessmentId}>{busy ? t('saving') : t('saveCorrection')}</Button></div>
  </form>;
}
