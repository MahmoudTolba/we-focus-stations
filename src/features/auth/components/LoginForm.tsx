'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { AppLocale } from '@/i18n/locale';
import { loginAction } from '../actions';
import { loginSchema, type LoginInput } from '../schemas';

export function LoginForm() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('login');
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema(locale)),
    defaultValues: { locale, email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await loginAction(values);
    if (!result.ok) {
      if (result.error.fields) {
        for (const [field, message] of Object.entries(result.error.fields)) {
          if (field === 'email' || field === 'password') setError(field, { message });
        }
      }
      if (result.error.code !== 'invalid_input') setServerError(t(`errors.${result.error.code}`));
      return;
    }
    router.replace(result.data.destination as never);
  });

  return <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
    <input type="hidden" {...register('locale')} />
    <label className="block space-y-2">
      <span className="font-semibold">{t('email')}</span>
      <Input type="email" autoComplete="username" autoCapitalize="none" {...register('email')} aria-invalid={Boolean(errors.email)} />
      {errors.email && <span className="text-sm text-red-800" role="alert">{errors.email.message}</span>}
    </label>
    <label className="block space-y-2">
      <span className="font-semibold">{t('password')}</span>
      <Input type="password" autoComplete="current-password" {...register('password')} aria-invalid={Boolean(errors.password)} />
      {errors.password && <span className="text-sm text-red-800" role="alert">{errors.password.message}</span>}
    </label>
    {serverError && <p className="rounded-lg bg-red-50 p-3 text-red-900" role="alert">{serverError}</p>}
    <Button type="submit" className="w-full" disabled={isSubmitting}>{t('submit')}</Button>
  </form>;
}
