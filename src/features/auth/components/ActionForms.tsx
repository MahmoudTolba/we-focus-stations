'use client';

import { useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter as useLocaleRouter } from '@/i18n/navigation';
import { useRouter } from 'next/navigation';
import { Badge, Button, Input, Select } from '@/components/ui';
import { displayNameFor, isRoleWordName } from '@/lib/auth/display-name';
import { useToast } from '@/components/ui/toast';
import { assignUserToClassAction, changePasswordAction, createStaffAction, generateJoinCodeAction, updateStaffAction } from '../actions';
import type { AppRole } from '@/lib/auth/authorization';

const staffRoleOptions: AppRole[] = ['admin', 'teacher', 'observer', 'supervisor'];
type ProfileItem = { id: string; full_name: string | null; role: AppRole; locale: string; email: string };
type ClassItem = { id: string; name: string };

function useActionError(namespace: 'admin' | 'passwordChange' | 'teacher') {
  const t = useTranslations(`${namespace}.errors`);
  return (code: string) => t.has(code) ? t(code) : t('unexpected');
}

export function CreateStaffForm() {
  const t = useTranslations('admin'); const locale = useLocale(); const errorMessage = useActionError('admin');
  const roleT = useTranslations('roles');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { showToast } = useToast();
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError(''); setBusy(true);
    const form = new FormData(formElement);
    const result = await createStaffAction({ locale, email: form.get('email'), temporaryPassword: form.get('temporaryPassword'), fullName: form.get('fullName'), role: form.get('role'), accountLocale: form.get('accountLocale') });
    setBusy(false);
    if (!result.ok) { setError(errorMessage(result.error.code)); showToast('error'); return; }
    formElement.reset();
    showToast('success', t('created'));
    router.refresh();
  }
  return <form onSubmit={submit} className="grid gap-3 rounded-xl border border-line bg-surface-muted p-4 sm:grid-cols-2">
    <h2 className="text-xl font-bold sm:col-span-2">{t('createStaff')}</h2>
    <label className="space-y-1"><span>{t('email')}</span><Input name="email" type="email" autoComplete="email" required /></label>
    <label className="space-y-1"><span>{t('temporaryPassword')}</span><Input name="temporaryPassword" type="password" autoComplete="new-password" minLength={12} required /></label>
    <label className="space-y-1"><span>{t('fullName')}</span><Input name="fullName" required minLength={2} /></label>
    <label className="space-y-1"><span>{t('role')}</span><Select name="role" defaultValue="teacher">{staffRoleOptions.map((role) => <option key={role} value={role}>{roleT(role)}</option>)}</Select></label>
    <label className="space-y-1"><span>{t('locale')}</span><Select name="accountLocale" defaultValue="ar"><option value="ar">العربية</option><option value="en">English</option></Select></label>
    {error && <p className="text-red-800 sm:col-span-2" role="alert">{error}</p>}
    <Button type="submit" disabled={busy} className="sm:col-span-2">{t('create')}</Button>
  </form>;
}

export function StaffManagement({ users, classes }: { users: ProfileItem[]; classes: ClassItem[] }) {
  const t = useTranslations('admin'); const ct = useTranslations('common'); const locale = useLocale(); const errorMessage = useActionError('admin');
  const roleT = useTranslations('roles');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { showToast } = useToast();
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const result = await updateStaffAction({ locale, userId: form.get('userId'), fullName: form.get('fullName'), role: form.get('role'), accountLocale: form.get('accountLocale') });
    setBusy(false);
    if (!result.ok) { setError(errorMessage(result.error.code)); showToast('error'); return; }
    showToast('success', t('updated')); router.refresh();
  }
  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const result = await assignUserToClassAction({ locale, userId: form.get('userId'), classId: form.get('classId') });
    setBusy(false);
    if (!result.ok) { setError(errorMessage(result.error.code)); showToast('error'); return; }
    showToast('success', t('assigned'));
  }
  return <section className="space-y-5">
    <h2 className="text-xl font-bold">{t('users')}</h2>
    {users.map((user) => <div key={user.id} className="grid gap-3 rounded-xl border bg-surface p-4 sm:grid-cols-5">
      <div className="sm:col-span-2">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {displayNameFor({ fullName: user.full_name, email: user.email }, ct('userFallback'))}
          {(!user.full_name?.trim() || isRoleWordName(user.full_name)) && <Badge tone="warning">{t('nameMissing')}</Badge>}
        </p>
        <p className="text-sm text-muted">{user.email}</p>
      </div>
      <form onSubmit={submit} className="contents">
        <input name="userId" type="hidden" value={user.id} />
        <Input name="fullName" aria-label={t('fullName')} defaultValue={user.full_name ?? ''} required />
        <Select name="role" aria-label={t('role')} defaultValue={user.role}>{staffRoleOptions.map((role) => <option key={role} value={role}>{roleT(role)}</option>)}</Select>
        <Select name="accountLocale" aria-label={t('locale')} defaultValue={user.locale}><option value="ar">العربية</option><option value="en">English</option></Select>
        <Button type="submit" disabled={busy}>{t('save')}</Button>
      </form>
    </div>)}
    {!users.length && <p>{t('emptyUsers')}</p>}
    <h2 className="pt-4 text-xl font-bold">{t('assignments')}</h2>
    <form onSubmit={assign} className="grid gap-3 rounded-xl border bg-surface p-4 sm:grid-cols-3">
      <Select name="userId" required defaultValue=""><option value="" disabled>{t('selectUser')}</option>{users.filter((user) => user.role !== 'admin').map((user) => <option key={user.id} value={user.id}>{displayNameFor({ fullName: user.full_name, email: user.email }, ct('userFallback'))}</option>)}</Select>
      <Select name="classId" required defaultValue=""><option value="" disabled>{t('selectClass')}</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
      <Button disabled={busy}>{t('assign')}</Button>
    </form>
    {error && <p className="text-red-800" role="alert">{error}</p>}
  </section>;
}

export function ChangePasswordForm() {
  const t = useTranslations('passwordChange'); const locale = useLocale(); const errorMessage = useActionError('passwordChange');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { showToast } = useToast();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setError('');
    const form = new FormData(formElement);
    const result = await changePasswordAction({ locale, password: form.get('password'), confirmPassword: form.get('confirmPassword') });
    setBusy(false);
    if (!result.ok) { setError(errorMessage(result.error.code)); showToast('error'); return; }
    formElement.reset(); showToast('success', t('updated'));
  }
  return <form onSubmit={submit} className="max-w-xl space-y-4 rounded-xl border bg-surface p-5">
    <label className="block space-y-2"><span>{t('newPassword')}</span><Input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
    <label className="block space-y-2"><span>{t('confirmPassword')}</span><Input name="confirmPassword" type="password" autoComplete="new-password" minLength={1} required /></label>
    {error && <p className="text-red-800" role="alert">{error}</p>}<Button disabled={busy}>{t('submit')}</Button>
  </form>;
}

export function GenerateJoinCodeForm({ sessionId }: { sessionId: string }) {
  const t = useTranslations('teacher'); const locale = useLocale(); const errorMessage = useActionError('teacher');
  const [code, setCode] = useState<string | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { showToast } = useToast();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const result = await generateJoinCodeAction({ locale, sessionId, expiresInMinutes: Number(form.get('expiresInMinutes')) });
    setBusy(false);
    if (!result.ok) { setError(errorMessage(result.error.code)); showToast('error'); return; }
    setCode(result.data.code); showToast('success', t('codeGenerated'));
  }
  return <form onSubmit={submit} className="space-y-4 rounded-xl border bg-surface p-5">
    <label className="block space-y-2"><span>{t('expiresIn')}</span><Select name="expiresInMinutes" defaultValue="60">{[15,30,60,120,240].map((minute) => <option key={minute} value={minute}>{minute} {t('minutes')}</option>)}</Select></label>
    <Button disabled={busy}>{code ? t('regenerate') : t('generate')}</Button>
    {code && <p data-testid="join-code-value" className="rounded-xl bg-brand-50 p-5 text-center text-3xl font-bold tracking-[0.2em] text-brand-900" dir="ltr">{code}</p>}
    {error && <p className="text-red-800" role="alert">{error}</p>}
  </form>;
}

export function SwitchStudentForm({ sessionId }: { sessionId: string }) {
  const t = useTranslations('join'); const locale = useLocale();
  const router = useLocaleRouter();
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const result = await (await import('../actions')).switchStudentAction({ locale, sessionId, studentCode: form.get('studentCode') });
    setBusy(false);
    if (!result.ok) { setError(result.error.code === 'rate_limited' ? t('rateLimited') : t('switchFailed')); return; }
    router.replace(`/student?sessionId=${encodeURIComponent(sessionId)}` as never);
  }
  return <form onSubmit={submit} className="space-y-3 rounded-xl border bg-surface p-4">
    <h2 className="text-lg font-bold">{t('switchTitle')}</h2><p className="text-muted">{t('switchDescription')}</p>
    <Input name="studentCode" autoComplete="off" autoCapitalize="characters" placeholder={t('studentCode')} required />
    <Button disabled={busy}>{t('switch')}</Button>{error && <p role="alert" className="text-red-800">{error}</p>}
  </form>;
}
