'use client';

import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { saveAttendanceAction } from '../actions';

const formSchema = z.object({ records: z.array(z.object({ studentId: z.uuid(), status: z.enum(['present', 'absent', '']) })) });
type AttendanceRecord = { studentId: string; status: 'present' | 'absent' | '' };
export function AttendanceForm({ sessionId, students, initial }: { sessionId: string; students: { id: string; code: string; display_name: string }[]; initial: { student_id: string; status: 'present' | 'absent' }[] }) {
  const t = useTranslations('planning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  const statusByStudent = new Map(initial.map((row) => [row.student_id, row.status]));
  const { register, control, handleSubmit } = useForm<{ records: AttendanceRecord[] }>({
    resolver: zodResolver(formSchema), defaultValues: { records: students.map((student) => ({ studentId: student.id, status: statusByStudent.get(student.id) ?? '' })) },
  });
  const { fields } = useFieldArray({ control, name: 'records' });
  const submit = handleSubmit(async (values) => {
    const records = values.records.filter((record) => record.status !== '').map((record) => ({ studentId: record.studentId, status: record.status as 'present' | 'absent' }));
    if (!records.length) return;
    setBusy(true); const result = await saveAttendanceAction({ sessionId, records }); setBusy(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('attendanceSaved', { count: result.data.saved })); router.refresh();
  });
  return <form onSubmit={submit} className="space-y-4"><p className="text-slate-600">{t('attendanceHelp')}</p><div className="grid gap-3 sm:grid-cols-2">{fields.map((field, index) => <label key={field.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><span>{students[index]?.code} · {students[index]?.display_name}</span><Select aria-label={`${t('attendance')} ${students[index]?.code}`} {...register(`records.${index}.status`)}><option value="">{t('notRecorded')}</option><option value="present">{t('present')}</option><option value="absent">{t('absent')}</option></Select><input type="hidden" {...register(`records.${index}.studentId`)} /></label>)}</div><Button disabled={busy}>{busy ? t('saving') : t('saveAttendance')}</Button></form>;
}
