'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { copySessionActivitiesAction, copyTemplateActivitiesAction, createSessionTemplateAction, transitionSessionAction } from '../actions';

export function SessionActions({ sessionId, status, approved, sources, templates, mode = 'stations' }: { sessionId: string; status: 'draft' | 'ready' | 'running' | 'finished'; approved: boolean; sources: { id: string; lesson_title: string }[]; templates: { id: string; name: string }[]; mode?: 'stations' | 'traditional' }) {
  const t = useTranslations('planning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function transition(next: 'ready' | 'running' | 'finished') {
    setBusy(true); const result = await transitionSessionAction({ sessionId, status: next }); setBusy(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('statusSaved')); router.refresh();
  }
  async function saveTemplate(formData: FormData) {
    const name = String(formData.get('name') ?? ''); setBusy(true); const result = await createSessionTemplateAction({ sessionId, name }); setBusy(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('templateSaved')); router.refresh();
  }
  async function copy(formData: FormData) {
    const sourceSessionId = String(formData.get('sourceSessionId') ?? ''); setBusy(true); const result = await copySessionActivitiesAction({ targetSessionId: sessionId, sourceSessionId }); setBusy(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('activitiesCopied', { count: result.data.copied })); router.refresh();
  }
  async function copyTemplate(formData: FormData) {
    const templateId = String(formData.get('templateId') ?? ''); setBusy(true); const result = await copyTemplateActivitiesAction({ targetSessionId: sessionId, templateId }); setBusy(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('activitiesCopied', { count: result.data.copied })); router.refresh();
  }
  return <div className="space-y-4">
    {!approved && <div className="flex flex-wrap gap-3">{status === 'draft' && <Button disabled={busy} onClick={() => transition('ready')}>{t('markReady')}</Button>}{status === 'ready' && <Button disabled={busy} onClick={() => transition('running')}>{t('startSession')}</Button>}{status === 'running' && mode === 'stations' && <Button disabled={busy} onClick={() => transition('finished')}>{t('finishSession')}</Button>}</div>}
    {!approved && ['draft', 'ready'].includes(status) && <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2">
      <form action={saveTemplate} className="flex items-end gap-2"><label className="flex-1 space-y-1"><span>{t('templateName')}</span><Input name="name" required maxLength={100} /></label><Button disabled={busy}>{t('saveTemplate')}</Button></form>
      <form action={copy} className="flex items-end gap-2"><label className="flex-1 space-y-1"><span>{t('copyFrom')}</span><Select name="sourceSessionId" required defaultValue=""><option value="">{t('choose')}</option>{sources.filter((item) => item.id !== sessionId).map((item) => <option key={item.id} value={item.id}>{item.lesson_title}</option>)}</Select></label><Button variant="secondary" disabled={busy}>{t('copyActivities')}</Button></form>
      <form action={copyTemplate} className="flex items-end gap-2"><label className="flex-1 space-y-1"><span>{t('copyTemplate')}</span><Select name="templateId" required defaultValue=""><option value="">{t('choose')}</option>{templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></label><Button variant="secondary" disabled={busy}>{t('copyActivities')}</Button></form>
    </div>}
  </div>;
}
