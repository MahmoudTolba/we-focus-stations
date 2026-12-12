'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { AppLocale } from '@/i18n/locale';
import { joinSessionAction } from '../actions';
import { joinSchema } from '../schemas';

type JoinInput = { locale: AppLocale; joinCode: string; studentCode: string };

export function JoinForm() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('join');
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, setError, setValue, formState: { errors, isSubmitting } } = useForm<JoinInput>({
    resolver: zodResolver(joinSchema(locale)),
    defaultValues: { locale, joinCode: '', studentCode: '' },
  });

  // Landing join strip may prefill via ?joinCode=&studentCode= — validate
  // with the same schema and prefill only; never auto-submit.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const candidate = {
      locale,
      joinCode: params.get('joinCode') ?? '',
      studentCode: params.get('studentCode') ?? '',
    };
    const parsed = joinSchema(locale).safeParse(candidate);
    if (parsed.success) {
      setValue('joinCode', parsed.data.joinCode);
      setValue('studentCode', parsed.data.studentCode);
    }
  }, [locale, setValue]);

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await joinSessionAction(values);
    if (!result.ok) {
      if (result.error.fields) {
        for (const [field, message] of Object.entries(result.error.fields)) {
          if (field === 'joinCode' || field === 'studentCode') setError(field, { message });
        }
      }
      if (result.error.code !== 'invalid_input') {
        if (result.error.code === 'rate_limited') {
          const minutes = Math.max(1, Math.ceil((result.error.retryAfterSeconds ?? 900) / 60));
          setServerError(t('rateLimitedRetry', { minutes }));
        } else {
          const key = result.error.code === 'invalid_join' ? 'invalid'
            : result.error.code === 'session_not_running' ? 'sessionNotRunning'
            : result.error.code === 'requires_logout' ? 'requiresLogout'
            : result.error.code === 'already_joined' ? 'alreadyJoined' : 'unexpected';
          setServerError(t(key));
        }
      }
      return;
    }
    router.replace(`/student?sessionId=${encodeURIComponent(result.data.sessionId)}` as never);
  });

  return <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
    <input type="hidden" {...register('locale')} />
    <label className="block space-y-2"><span className="font-semibold">{t('sessionCode')}</span><Input autoComplete="off" autoCapitalize="characters" {...register('joinCode')} aria-invalid={Boolean(errors.joinCode)} />{errors.joinCode && <span className="text-sm text-red-800" role="alert">{errors.joinCode.message}</span>}</label>
    <label className="block space-y-2"><span className="font-semibold">{t('studentCode')}</span><Input autoComplete="off" autoCapitalize="characters" {...register('studentCode')} aria-invalid={Boolean(errors.studentCode)} />{errors.studentCode && <span className="text-sm text-red-800" role="alert">{errors.studentCode.message}</span>}</label>
    {serverError && <p className="rounded-lg bg-red-50 p-3 text-red-900" role="alert">{serverError}</p>}
    <Button type="submit" className="w-full" disabled={isSubmitting}>{t('submit')}</Button>
  </form>;
}
