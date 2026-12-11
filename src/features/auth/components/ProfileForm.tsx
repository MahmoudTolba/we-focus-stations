'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { updateMyProfileNameAction } from '../actions';
import { profileNameSchema } from '../schemas';
import type { AppLocale } from '@/i18n/locale';

export function ProfileForm({ initialFullName }: { initialFullName: string }) {
  const t = useTranslations('profile');
  const locale = useLocale() as AppLocale;
  const { showToast } = useToast();
  const router = useRouter();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ locale: AppLocale; fullName: string }>({
    resolver: zodResolver(profileNameSchema(locale)),
    defaultValues: { locale, fullName: initialFullName },
  });

  const submit = handleSubmit(async (values) => {
    const result = await updateMyProfileNameAction({ locale, fullName: values.fullName });
    showToast(result.ok ? 'success' : 'error', result.ok ? t('saved') : t(`errors.${result.error.code === 'invalid_input' ? 'invalid_input' : 'save_failed'}`));
    if (result.ok) router.refresh();
  });

  return <form onSubmit={submit} className="max-w-md space-y-4">
    <Field label={t('fullName')} error={errors.fullName?.message}>
      <Input
        id="profile-full-name"
        aria-invalid={errors.fullName ? true : undefined}
        maxLength={80}
        {...register('fullName')}
      />
    </Field>
    <Button type="submit" disabled={isSubmitting}>{isSubmitting ? t('save') : t('save')}</Button>
  </form>;
}
