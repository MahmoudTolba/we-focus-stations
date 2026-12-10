'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { createClassAction } from '../actions';
import { classSchema } from '../schemas';

export function ClassForm() {
  const t = useTranslations('classes'); const { showToast } = useToast(); const router = useRouter(); const [pending, setPending] = useState(false);
  const { register, handleSubmit, reset } = useForm({ resolver: zodResolver(classSchema), defaultValues: { name: '', academicYear: '' } });
  const submit = handleSubmit(async (values) => {
    setPending(true); const result = await createClassAction(values); setPending(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('saved')); reset(); router.refresh();
  });
  return <form className="grid gap-3 sm:grid-cols-3" onSubmit={submit}><label className="space-y-1"><span>{t('name')}</span><Input {...register('name')} /></label><label className="space-y-1"><span>{t('academicYear')}</span><Input {...register('academicYear')} /></label><div className="self-end"><Button disabled={pending}>{t('create')}</Button></div></form>;
}
