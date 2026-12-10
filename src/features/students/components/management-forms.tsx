'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { deleteClassAction, deleteStudentAction, updateClassAction, updateStudentAction } from '../actions';

export function ClassEditForm({ item }: { item: { id: string; name: string; academic_year: string | null } }) {
  const t = useTranslations('classes'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function save(formData: FormData) {
    setBusy(true); const result = await updateClassAction({ id: item.id, name: formData.get('name'), academicYear: formData.get('academicYear') }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'saved' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  async function remove() {
    setBusy(true); const result = await deleteClassAction({ id: item.id }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'deleted' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <div className="flex flex-wrap items-end gap-2"><form action={save} className="flex flex-wrap items-end gap-2"><label><span className="sr-only">{t('name')}</span><Input name="name" defaultValue={item.name} required /></label><label><span className="sr-only">{t('academicYear')}</span><Input name="academicYear" defaultValue={item.academic_year ?? ''} /></label><Button variant="secondary" disabled={busy}>{t('save')}</Button></form><Button variant="ghost" disabled={busy} onClick={remove}>{t('delete')}</Button></div>;
}

export function StudentEditForm({ item }: { item: { id: string; class_id: string; code: string; display_name: string } }) {
  const t = useTranslations('classes'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function save(formData: FormData) {
    setBusy(true); const result = await updateStudentAction({ id: item.id, classId: item.class_id, code: formData.get('code'), displayName: formData.get('displayName') }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'saved' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  async function remove() {
    setBusy(true); const result = await deleteStudentAction({ id: item.id }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'deleted' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <div className="flex flex-wrap items-end gap-2"><form action={save} className="flex flex-wrap items-end gap-2"><label><span className="sr-only">{t('studentCode')}</span><Input name="code" defaultValue={item.code} required pattern="ST[0-9]{2,4}" /></label><label><span className="sr-only">{t('studentName')}</span><Input name="displayName" defaultValue={item.display_name} required /></label><Button variant="secondary" disabled={busy}>{t('save')}</Button></form><Button variant="ghost" disabled={busy} onClick={remove}>{t('delete')}</Button></div>;
}
