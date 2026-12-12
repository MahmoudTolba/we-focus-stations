'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { createSessionAction, updateSessionAction } from '../actions';
import { sessionSchema, type SessionFormValues } from '../schemas';

type ClassOption = { id: string; name: string };
type TeacherOption = { id: string; full_name: string };
export function SessionForm({ classes, teachers, teacherId, canChooseTeacher = false, initial }: { classes: ClassOption[]; teachers: TeacherOption[]; teacherId: string; canChooseTeacher?: boolean; initial?: SessionFormValues & { id: string } }) {
  const t = useTranslations('planning'); const router = useRouter(); const { showToast } = useToast();
  const [pending, setPending] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema), defaultValues: initial ? { ...initial } : { lessonTitle: '', sessionDate: new Date().toISOString().slice(0, 10), classId: '', teacherId, measurementType: 'during', mode: 'stations', startTime: '12:30', endTime: '13:20' },
  });
  const submit = handleSubmit(async (values) => {
    setPending(true);
    const result = initial ? await updateSessionAction({ ...values, id: initial.id }) : await createSessionAction(values);
    setPending(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('sessionSaved'));
    if (!initial && result.data && 'id' in result.data) router.push(`/teacher/sessions/${result.data.id}`);
    router.refresh();
  });
  return <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
    <label className="space-y-1 sm:col-span-2"><span>{t('lessonTitle')}</span><Input {...register('lessonTitle')} />{errors.lessonTitle && <small role="alert">{t('required')}</small>}</label>
    <label className="space-y-1"><span>{t('date')}</span><Input type="date" {...register('sessionDate')} /></label>
    <label className="space-y-1"><span>{t('class')}</span><Select {...register('classId')}><option value="">{t('choose')}</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></label>
    {canChooseTeacher && <label className="space-y-1"><span>{t('teacher')}</span><Select {...register('teacherId')}><option value="">{t('choose')}</option>{teachers.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}</Select></label>}
    <label className="space-y-1"><span>{t('measurementType')}</span><Select {...register('measurementType')}><option value="pre">{t('pre')}</option><option value="during">{t('during')}</option><option value="post">{t('post')}</option></Select></label>
    <label className="space-y-1"><span>{t('mode')}</span><Select {...register('mode')}><option value="stations">{t('stationsMode')}</option><option value="traditional">{t('traditionalMode')}</option></Select></label>
    <label className="space-y-1"><span>{t('startTime')}</span><Input type="time" {...register('startTime')} /></label>
    <label className="space-y-1"><span>{t('endTime')}</span><Input type="time" {...register('endTime')} /></label>
    <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? t('saving') : t('createSession')}</Button></div>
  </form>;
}
