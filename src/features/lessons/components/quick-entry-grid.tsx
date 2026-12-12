'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { saveQuickEntryRowAction } from '../actions';
import { validateQuickEntryRow, type QuickEntryRow } from '../quick-entry';
import type { QuickEntryAssessment } from '../queries';

type Student = { id: string; code: string; display_name: string };
type AttendanceValue = 'present' | 'absent' | '';
type RowStatus = 'idle' | 'saving' | 'saved' | 'error';

export function QuickEntryGrid({ sessionId, students, attendance, completions, assessments, scoreByAssessment, defaultAssessmentId, disabled = false }: {
  sessionId: string;
  students: Student[];
  attendance: { student_id: string; status: 'present' | 'absent' }[];
  completions: Record<string, { completed: boolean; on_time: boolean }>;
  assessments: QuickEntryAssessment[];
  scoreByAssessment: Record<string, Record<string, number>>;
  defaultAssessmentId: string | null;
  disabled?: boolean;
}) {
  const t = useTranslations('planning');
  const [assessmentId, setAssessmentId] = useState<string>(defaultAssessmentId ?? assessments[0]?.id ?? '');
  const attendanceByStudent = new Map(attendance.map((row) => [row.student_id, row.status]));
  return <div className="space-y-3">
    <p className="text-muted">{t('quickEntryHelp')}</p>
    {assessments.length > 0 ? <label className="block max-w-sm space-y-1">
      <span>{t('assessment')}</span>
      <Select aria-label={t('assessment')} value={assessmentId} onChange={(event) => setAssessmentId(event.target.value)}>
        {assessments.map((assessment) => <option key={assessment.id} value={assessment.id}>{assessment.kind === 'pre' ? t('pre') : t('post')} · {assessment.version}</option>)}
      </Select>
    </label> : <p className="text-muted">{t('noAssessment')}</p>}
    <div className="space-y-2">
      {students.map((student) => (
        <QuickEntryRow
          key={`${assessmentId}:${student.id}`}
          sessionId={sessionId}
          student={student}
          assessmentId={assessmentId || null}
          initialAttendance={(attendanceByStudent.get(student.id) ?? '') as AttendanceValue}
          initialCompletion={completions[student.id] ?? null}
          initialScore={assessmentId ? scoreByAssessment[assessmentId]?.[student.id] ?? null : null}
          disabled={disabled}
        />
      ))}
    </div>
  </div>;
}

function QuickEntryRow({ sessionId, student, assessmentId, initialAttendance, initialCompletion, initialScore, disabled }: {
  sessionId: string;
  student: Student;
  assessmentId: string | null;
  initialAttendance: AttendanceValue;
  initialCompletion: { completed: boolean; on_time: boolean } | null;
  initialScore: number | null;
  disabled: boolean;
}) {
  const t = useTranslations('planning'); const { showToast } = useToast(); const router = useRouter();
  const [attendance, setAttendance] = useState<AttendanceValue>(initialAttendance);
  const [status, setStatus] = useState<RowStatus>('idle');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<QuickEntryRow | null>(null);
  const absent = attendance === 'absent';

  async function send(payload: QuickEntryRow) {
    setStatus('saving'); setErrorCode(null);
    const result = await saveQuickEntryRowAction(payload);
    if (!result.ok) {
      setStatus('error');
      setErrorCode(result.error);
      showToast('error', t(`errors.${result.error}`));
      return;
    }
    setStatus('saved');
    showToast('success', t('savedRow'));
    router.refresh();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    const fields = new FormData(form);
    const scoreRaw = String(fields.get('score') ?? '').trim();
    const completedRaw = String(fields.get('completed') ?? '');
    const onTimeRaw = String(fields.get('onTime') ?? '');
    const payload: QuickEntryRow = {
      sessionId,
      assessmentId,
      studentId: student.id,
      attendance: attendance || null,
      completed: completedRaw === '' ? null : completedRaw === 'true',
      onTime: onTimeRaw === '' ? null : onTimeRaw === 'true',
      score: scoreRaw === '' ? null : Number(scoreRaw),
    };
    const localError = validateQuickEntryRow(payload);
    if (localError) {
      setStatus('error');
      setErrorCode(localError);
      showToast('error', t(`errors.${localError}`));
      return;
    }
    setLastPayload(payload);
    await send(payload);
  }

  const boolDefault = (value: boolean | null | undefined) => (value == null ? '' : String(value));
  return <form noValidate onSubmit={submit} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
    <span className="font-semibold sm:col-span-2 lg:col-span-1">{student.code} · {student.display_name}</span>
    <label className="space-y-1"><span className="text-sm">{t('attendance')}</span>
      <Select name="attendance" aria-label={`${t('attendance')} ${student.code}`} value={attendance} disabled={disabled}
        onChange={(event) => { setAttendance(event.target.value as AttendanceValue); setStatus('idle'); }}>
        <option value="">{t('notRecorded')}</option>
        <option value="present">{t('present')}</option>
        <option value="absent">{t('absent')}</option>
      </Select>
    </label>
    <label className="space-y-1"><span className="text-sm">{t('completed')}</span>
      <Select name="completed" aria-label={`${t('completed')} ${student.code}`} defaultValue={boolDefault(initialCompletion?.completed)} disabled={disabled || absent}>
        <option value="">—</option>
        <option value="true">{t('yes')}</option>
        <option value="false">{t('no')}</option>
      </Select>
    </label>
    <label className="space-y-1"><span className="text-sm">{t('onTime')}</span>
      <Select name="onTime" aria-label={`${t('onTime')} ${student.code}`} defaultValue={boolDefault(initialCompletion?.on_time)} disabled={disabled || absent}>
        <option value="">—</option>
        <option value="true">{t('yes')}</option>
        <option value="false">{t('no')}</option>
      </Select>
    </label>
    <label className="space-y-1"><span className="text-sm">{t('score')}</span>
      <Input name="score" type="number" min="0" max="10" step="0.5" inputMode="decimal" aria-label={`${t('score')} ${student.code}`}
        defaultValue={initialScore ?? ''} disabled={disabled || absent || !assessmentId} placeholder="0–10" />
    </label>
    <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
      {!disabled && <Button type="submit" variant="secondary" disabled={status === 'saving'}>{status === 'saving' ? t('saving') : t('saveRow')}</Button>}
      {status === 'saved' && <span role="status" className="font-semibold text-brand-800 dark:text-brand-300">✓ {t('savedRow')}</span>}
      {status === 'error' && <>
        <span role="alert" className="text-sm font-semibold text-red-700">{errorCode ? t(`errors.${errorCode}`) : t('errors.save_failed')}</span>
        {lastPayload && <Button type="button" variant="ghost" onClick={() => { void send(lastPayload); }}>{t('retryRow')}</Button>}
      </>}
    </div>
  </form>;
}
