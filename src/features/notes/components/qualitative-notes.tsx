'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { createQualitativeNoteAction } from '../actions';
import type { QualitativeNoteItem } from '../types';
import type { Database } from '@/types/database';

type Student = { id: string; code: string; display_name: string };
type Axis = Database['public']['Enums']['qualitative_axis'];
const axes: Axis[] = ['focus', 'participation', 'transition', 'completion'];

export function QualitativeNotes({ sessionId, students, notes, readOnly = false }: {
  sessionId: string; students: Student[]; notes: QualitativeNoteItem[]; readOnly?: boolean;
}) {
  const t = useTranslations('notes'); const { showToast } = useToast(); const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [axisFilter, setAxisFilter] = useState<string>('');
  const [studentFilter, setStudentFilter] = useState<string>('');
  const requestId = useRef('');

  const filtered = useMemo(() => notes.filter((note) =>
    (!axisFilter || note.axis === axisFilter) && (!studentFilter || note.student_id === studentFilter),
  ), [notes, axisFilter, studentFilter]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault();
    const fields = new FormData(form);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setBusy(true);
    const result = await createQualitativeNoteAction({
      sessionId,
      clientRequestId: requestId.current,
      axis: fields.get('axis'),
      studentId: String(fields.get('studentId') ?? '') || null,
      station: String(fields.get('station') ?? '') || null,
      observed: fields.get('observed'),
      interpretation: fields.get('interpretation'),
    });
    setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'saved' : `errors.${result.error}`));
    if (result.ok) { requestId.current = ''; form.reset(); router.refresh(); }
  }

  return <div className="space-y-4">
    {!readOnly && <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-slate-200 p-4 md:grid-cols-2">
      <label className="space-y-1"><span>{t('axisLabel')}</span>
        <Select name="axis" required defaultValue="focus">
          {axes.map((axis) => <option key={axis} value={axis}>{t(`axis.${axis}`)}</option>)}
        </Select>
      </label>
      <label className="space-y-1"><span>{t('student')}</span>
        <Select name="studentId" defaultValue="">
          <option value="">{t('none')}</option>
          {students.map((student) => <option key={student.id} value={student.id}>{student.code} · {student.display_name}</option>)}
        </Select>
      </label>
      <label className="space-y-1"><span>{t('station')}</span>
        <Select name="station" defaultValue="">
          <option value="">{t('none')}</option>
          <option value="digital">{t('stationDigital')}</option>
          <option value="movement">{t('stationMovement')}</option>
          <option value="writing">{t('stationWriting')}</option>
        </Select>
      </label>
      <label className="space-y-1 md:col-span-2"><span>{t('observed')}</span>
        <textarea name="observed" required maxLength={2000} className="min-h-20 w-full rounded-xl border border-slate-300 p-3" />
      </label>
      <label className="space-y-1 md:col-span-2"><span>{t('interpretation')}</span>
        <textarea name="interpretation" required maxLength={2000} className="min-h-20 w-full rounded-xl border border-slate-300 p-3" />
      </label>
      <div><Button disabled={busy}>{busy ? t('saving') : t('save')}</Button></div>
    </form>}

    <div className="flex flex-wrap gap-2">
      <label className="space-y-1"><span className="text-sm">{t('filterAxis')}</span>
        <Select aria-label={t('filterAxis')} value={axisFilter} onChange={(event) => setAxisFilter(event.target.value)}>
          <option value="">{t('allAxes')}</option>
          {axes.map((axis) => <option key={axis} value={axis}>{t(`axis.${axis}`)}</option>)}
        </Select>
      </label>
      <label className="space-y-1"><span className="text-sm">{t('filterStudent')}</span>
        <Select aria-label={t('filterStudent')} value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)}>
          <option value="">{t('allStudents')}</option>
          {students.map((student) => <option key={student.id} value={student.id}>{student.code} · {student.display_name}</option>)}
        </Select>
      </label>
    </div>

    <div className="space-y-2">
      {filtered.map((note) => (
        <article key={note.id} className="rounded-xl border border-slate-200 p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Badge>{t(`axis.${note.axis}`)}</Badge>
            {note.student_code && <span>{note.student_code}</span>}
            {note.station && <span>· {t(note.station === 'digital' ? 'stationDigital' : note.station === 'movement' ? 'stationMovement' : 'stationWriting')}</span>}
            <span className="text-sm font-normal text-slate-600">{note.created_at.slice(0, 10)}</span>
          </p>
          <p className="mt-2 whitespace-pre-wrap"><strong>{t('observed')}:</strong> {note.observed}</p>
          <p className="whitespace-pre-wrap"><strong>{t('interpretation')}:</strong> {note.interpretation}</p>
        </article>
      ))}
      {!filtered.length && <p className="text-slate-600">{t('noNotes')}</p>}
    </div>
  </div>;
}
