'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { gradeActivitySubmissionAction, recordKahootResultAction, removeActivityFileAction, saveActivityAction, saveMovementParticipationAction, seedParticleQuestionsAction, uploadActivityFileAction } from '../actions';
import { QuestionBuilder } from '@/features/assessments/components/question-builder';
import type { ActivityAttempt, ActivityRecord, ParticipationRecord } from '../queries';

type Student = { id: string; code: string; display_name: string };
const stations = ['digital', 'movement', 'writing'] as const;

export function ActivityWorkspace({ sessionId, activities, attempts, participation, presentStudents, locked, resultsLocked = false }: {
  sessionId: string; activities: ActivityRecord[]; attempts: ActivityAttempt[]; participation: ParticipationRecord[]; presentStudents: Student[]; locked: boolean; resultsLocked?: boolean;
}) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const byStation = new Map(activities.map((activity) => [activity.station, activity]));

  async function saveActivity(event: FormEvent<HTMLFormElement>, station: typeof stations[number]) {
    const form = event.currentTarget;
    event.preventDefault();
    const fields = new FormData(form);
    setBusy(`activity-${station}`);
    const result = await saveActivityAction({
      sessionId, station, title: fields.get('title'), instructions: fields.get('instructions'), durationMin: fields.get('durationMin'),
      materials: fields.get('materials'), steps: fields.get('steps'), safetyRules: fields.get('safetyRules'),
      externalUrl: fields.get('externalUrl'), kahootUrl: fields.get('kahootUrl'),
    });
    setBusy(null);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'activitySaved' : `errors.${result.error}`));
    if (result.ok) router.refresh();
  }

  async function uploadFile(event: FormEvent<HTMLFormElement>, activityId: string) {
    const form = event.currentTarget;
    event.preventDefault();
    const data = new FormData(form);
    data.set('activityId', activityId);
    setBusy(`file-${activityId}`);
    const result = await uploadActivityFileAction(data);
    setBusy(null);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'fileUploaded' : `errors.${result.error}`));
    if (result.ok) { form.reset(); router.refresh(); }
  }

  async function removeFile(fileId: string) {
    setBusy(fileId);
    const result = await removeActivityFileAction({ fileId });
    setBusy(null);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'fileRemoved' : `errors.${result.error}`));
    if (result.ok) router.refresh();
  }

  return <div className="space-y-5">
    {stations.map((station) => {
      const activity = byStation.get(station);
      const stationAttempts = attempts.filter((attempt) => attempt.activity_id === activity?.id);
      return <section className="space-y-4 rounded-2xl border border-slate-200 p-4" key={station}>
        <h3 className="text-xl font-bold">{t(`stations.${station}`)}</h3>
        <form className="grid gap-3 md:grid-cols-2" onSubmit={(event) => saveActivity(event, station)}>
          <label className="space-y-1"><span>{t('title')}</span><Input name="title" defaultValue={activity?.title ?? ''} required maxLength={160} disabled={locked} /></label>
          <label className="space-y-1"><span>{t('duration')}</span><Input name="durationMin" type="number" min="1" max="60" defaultValue={activity?.duration_min ?? 7} required disabled={locked} /></label>
          <label className="space-y-1 md:col-span-2"><span>{t('instructions')}</span><textarea className="min-h-24 w-full rounded-xl border border-slate-300 p-3" name="instructions" defaultValue={activity?.instructions ?? ''} required maxLength={5000} disabled={locked} /></label>
          <label className="space-y-1"><span>{t('materials')}</span><textarea className="min-h-20 w-full rounded-xl border border-slate-300 p-3" name="materials" defaultValue={activity?.materials ?? ''} maxLength={3000} disabled={locked} /></label>
          {station === 'movement' && <>
            <label className="space-y-1"><span>{t('steps')}</span><textarea className="min-h-20 w-full rounded-xl border border-slate-300 p-3" name="steps" defaultValue={activity?.steps ?? ''} maxLength={5000} disabled={locked} /></label>
            <label className="space-y-1 md:col-span-2"><span>{t('safetyRules')}</span><textarea className="min-h-20 w-full rounded-xl border border-slate-300 p-3" name="safetyRules" defaultValue={activity?.safety_rules ?? ''} maxLength={3000} disabled={locked} /></label>
          </>}
          {station !== 'movement' && <><input type="hidden" name="steps" value={activity?.steps ?? ''} /><input type="hidden" name="safetyRules" value={activity?.safety_rules ?? ''} /></>}
          <label className="space-y-1"><span>{t('externalUrl')}</span><Input name="externalUrl" type="url" defaultValue={activity?.external_url ?? ''} placeholder="https://" disabled={locked} /></label>
          {station === 'digital' && <label className="space-y-1"><span>{t('kahootUrl')}</span><Input name="kahootUrl" type="url" defaultValue={activity?.kahoot_url ?? ''} placeholder="https://" disabled={locked} /></label>}
          {station !== 'digital' && <input type="hidden" name="kahootUrl" value={activity?.kahoot_url ?? ''} />}
          {!locked && <div className="md:col-span-2"><Button disabled={busy === `activity-${station}`}>{busy === `activity-${station}` ? t('saving') : t('saveActivity')}</Button></div>}
        </form>

        {activity && <div className="space-y-4 border-t border-slate-200 pt-4">
          {station !== 'movement' && <QuestionBuilder key={`${activity.id}:${activity.questions.map((question) => question.id).join(',')}`} parentId={activity.id} parentType="activity" initialQuestions={activity.questions} />}
          {station === 'digital' && !locked && activity.questions.length === 0 && <Button variant="secondary" onClick={async () => {
            const result = await seedParticleQuestionsAction({ activityId: activity.id });
            showToast(result.ok ? 'success' : 'error', t(result.ok ? 'sampleQuestionsAdded' : `errors.${result.error}`));
            if (result.ok) router.refresh();
          }}>{t('addParticleExamples')}</Button>}
          <div className="space-y-2"><h4 className="font-semibold">{t('attachments')}</h4>
            {activity.files.map((file) => <div key={file.id} className="flex flex-wrap items-center gap-3"><a className="underline" href={file.signed_url} target="_blank" rel="noreferrer">{file.content_type === 'application/pdf' ? t('pdfFile') : t('imageFile')}</a>{!locked && <Button variant="ghost" disabled={busy === file.id} onClick={() => removeFile(file.id)}>{t('removeFile')}</Button>}</div>)}
            {!locked && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => uploadFile(event, activity.id)}><label className="space-y-1"><span>{t('uploadFile')}</span><Input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required /></label><Button variant="secondary" disabled={busy === `file-${activity.id}`}>{t('upload')}</Button></form>}
          </div>
          {station === 'movement' && <div className="space-y-2"><h4 className="font-semibold">{t('movementParticipation')}</h4><p>{activity.steps}</p><p>{t('safetyRules')}: {activity.safety_rules}</p>
            <MovementParticipationPanel activityId={activity.id} presentStudents={presentStudents} participation={participation.filter((row) => row.activity_id === activity.id)} disabled={resultsLocked} />
          </div>}
          {station === 'writing' && <p className="text-sm text-slate-600">{t('writingReviewNotice')}</p>}
          {station === 'digital' && activity.kahoot_url && !resultsLocked && presentStudents.length > 0 && <section className="space-y-2"><h4 className="font-semibold">{t('kahootResults')}</h4>{presentStudents.map((student) => <KahootResultForm key={student.id} activityId={activity.id} student={student} initialScore={stationAttempts.find((attempt) => attempt.student_id === student.id && attempt.source === 'kahoot_manual')?.score ?? null} />)}</section>}
          {stationAttempts.length > 0 && <section className="space-y-2"><h4 className="font-semibold">{t('studentResponses')}</h4>{stationAttempts.map((attempt) => <article key={attempt.id} className="space-y-2 rounded-xl bg-slate-50 p-3"><p className="font-semibold">{attempt.student_code} · {attempt.display_name}{attempt.source === 'kahoot_manual' ? ` · ${t('kahootManual')}` : ''}</p>
            {Object.entries(attempt.answers).map(([questionId, answer]) => <p key={questionId}>{activity.questions.find((question) => question.id === questionId)?.body}: {answer}</p>)}
            {attempt.status === 'submitted' && !resultsLocked && attempt.source !== 'kahoot_manual' && <ActivityGradeForm submissionId={attempt.id} minimum={attempt.auto_score} />}
            {attempt.score !== null && <Badge>{t('scoreLabel', { score: attempt.score })}</Badge>}
          </article>)}</section>}
        </div>}
      </section>;
    })}
  </div>;
}

export function MovementParticipationPanel({ activityId, presentStudents, participation, disabled = false }: { activityId: string; presentStudents: Student[]; participation: ParticipationRecord[]; disabled?: boolean }) {
  const t = useTranslations('learning');
  return <div className="space-y-2">{presentStudents.map((student) => <MovementParticipationForm key={student.id} activityId={activityId} student={student} initial={participation.find((row) => row.student_id === student.id)} disabled={disabled} />)}{!presentStudents.length && <p>{t('noPresentStudents')}</p>}</div>;
}

function MovementParticipationForm({ activityId, student, initial, disabled }: { activityId: string; student: Student; initial?: ParticipationRecord; disabled: boolean }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const fields = new FormData(form);
    setBusy(true);
    const result = await saveMovementParticipationAction({ activityId, studentId: student.id, participated: fields.get('participated') === 'true', notes: fields.get('notes') });
    setBusy(false); showToast(result.ok ? 'success' : 'error', t(result.ok ? 'participationSaved' : `errors.${result.error}`));
    if (result.ok) router.refresh();
  }
  return <form className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-4" onSubmit={submit}>
    <span className="self-center font-semibold">{student.code} · {student.display_name}</span>
    <label className="space-y-1"><span>{t('participation')}</span><Select name="participated" defaultValue={initial?.participated ? 'true' : 'false'} disabled={disabled}><option value="true">{t('participated')}</option><option value="false">{t('notParticipated')}</option></Select></label>
    <label className="space-y-1"><span>{t('notes')}</span><Input name="notes" defaultValue={initial?.notes ?? ''} maxLength={2000} disabled={disabled} /></label>
    {!disabled && <Button variant="secondary" disabled={busy}>{t('save')}</Button>}
  </form>;
}

function KahootResultForm({ activityId, student, initialScore }: { activityId: string; student: Student; initialScore: number | null }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false); const requestId = useRef('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const score = new FormData(form).get('score');
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setBusy(true);
    const result = await recordKahootResultAction({ activityId, studentId: student.id, clientRequestId: requestId.current, score });
    setBusy(false); showToast(result.ok ? 'success' : 'error', t(result.ok ? 'resultSaved' : `errors.${result.error}`));
    if (result.ok) { requestId.current = ''; router.refresh(); }
  }
  return <form className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-4" onSubmit={submit}>
    <span className="self-center font-semibold">{student.code} · {student.display_name}</span>
    <label className="space-y-1"><span>{t('scoreOutOfTen')}</span><Input name="score" type="number" min="0" max="10" step="0.5" defaultValue={initialScore ?? ''} required /></label>
    <span className="self-center text-sm text-slate-600">{t('kahootManual')}</span>
    <Button variant="secondary" disabled={busy}>{t('saveResult')}</Button>
  </form>;
}

function ActivityGradeForm({ submissionId, minimum }: { submissionId: string; minimum: number }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const score = new FormData(form).get('score');
    setBusy(true); const result = await gradeActivitySubmissionAction({ submissionId, score }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'gradeSaved' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <form className="flex flex-wrap items-end gap-2" onSubmit={submit}><label><span className="sr-only">{t('score')}</span><Input name="score" type="number" min={minimum} max="500" step="0.5" defaultValue={minimum} required /></label><Button variant="secondary" disabled={busy}>{t('saveGrade')}</Button></form>;
}
