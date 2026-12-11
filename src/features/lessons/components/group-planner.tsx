'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Card } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { assignGroupsAction } from '../actions';
import { balancedGroups, latinSquareRotation, type GroupName } from '../planning';

type Student = { id: string; code: string; display_name: string };
const names: GroupName[] = ['A', 'B', 'C'];
export function GroupPlanner({ sessionId, roster, initialGroups, locked }: { sessionId: string; roster: Student[]; initialGroups: Record<GroupName, string[]>; locked: boolean }) {
  const t = useTranslations('planning'); const { showToast } = useToast(); const router = useRouter();
  const [groups, setGroups] = useState<Record<GroupName, string[]>>(initialGroups);
  const [busy, setBusy] = useState(false);
  function moveStudent(studentId: string, name: GroupName) {
    setGroups((current) => ({
      A: current.A.filter((id) => id !== studentId), B: current.B.filter((id) => id !== studentId), C: current.C.filter((id) => id !== studentId),
      [name]: [...current[name].filter((id) => id !== studentId), studentId],
    }));
  }
  async function autoBalance() { setGroups(balancedGroups(roster.map((item) => item.id))); }
  async function save() {
    setBusy(true);
    const result = await assignGroupsAction({ sessionId, groups: names.map((name) => ({ name, studentIds: groups[name] })) });
    setBusy(false);
    if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
    showToast('success', t('groupsSaved')); router.refresh();
  }
  return <div className="space-y-4">
    {!locked && <div className="flex flex-wrap gap-3"><Button type="button" variant="secondary" onClick={autoBalance}>{t('autoBalance')}</Button><Button type="button" onClick={save} disabled={busy}>{busy ? t('saving') : t('saveGroups')}</Button></div>}
    <div className="grid gap-4 md:grid-cols-3">{names.map((name) => <Card key={name}>
      <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-bold">{t('group')} {name}</h3><span data-testid="group-count" data-group={name}>{groups[name].length}</span></div>
      <ol className="mb-4 list-inside list-disc">{groups[name].map((id) => { const student = roster.find((row) => row.id === id); return student ? <li key={id}>{student.code} · {student.display_name}</li> : null; })}</ol>
      <p className="font-semibold">{t('rotation')}</p><ol className="list-inside list-decimal">{latinSquareRotation(name).map((station, index) => <li key={station}>{t(`station.${station}`)} <span className="text-muted">({t('round')} {index + 1})</span></li>)}</ol>
      {!locked && <div className="mt-4 space-y-2"><p className="font-semibold">{t('assignStudent')}</p>{roster.map((student) => { const assigned = names.find((groupName) => groups[groupName].includes(student.id)) ?? ''; return <label key={student.id} className="flex items-center justify-between gap-2"><span>{student.code}</span><select aria-label={`${t('group')} ${student.code}`} className="min-h-11 rounded-lg border px-2" value={assigned} onChange={(event) => event.target.value && moveStudent(student.id, event.target.value as GroupName)}><option value="">{t('unassigned')}</option>{names.map((groupName) => <option key={groupName} value={groupName}>{t('group')} {groupName}</option>)}</select></label>; })}</div>}
    </Card>)}</div>
  </div>;
}
