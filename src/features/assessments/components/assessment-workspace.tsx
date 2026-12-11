'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Badge, Button, Card, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import {
  closeAssessmentAction, createAssessmentAction, gradeAssessmentSubmissionAction, recordManualAssessmentResultAction,
  saveIndividualTaskAction, saveIndividualTaskCompletionAction,
} from '../actions';
import { QuestionBuilder } from './question-builder';
import type { AssessmentAttempt, AssessmentRecord, IndividualTask } from '../queries';
import type { Database } from '@/types/database';

type Student = { id: string; code: string; display_name: string };
type Completion = { student_id: string; completed: boolean; on_time: boolean };
type TaskPhase = Database['public']['Enums']['session_phase'] | null;

export function AssessmentWorkspace({ sessionId, assessments, attempts, presentStudents, task, completions, locked, resultsLocked = false, phase, activeAssessmentId }: {
  sessionId: string; assessments: AssessmentRecord[]; attempts: AssessmentAttempt[]; presentStudents: Student[];
  task: IndividualTask; completions: Completion[]; locked: boolean; resultsLocked?: boolean; phase: TaskPhase; activeAssessmentId: string | null;
}) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState<string | null>(null);
  async function createTest(kind: 'pre' | 'post') {
    setBusy(kind); const result = await createAssessmentAction({ sessionId, kind }); setBusy(null);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'testCreated' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <div className="space-y-5">
    {!locked && <Card><h3 className="text-lg font-bold">{t('createTests')}</h3><div className="mt-3 flex flex-wrap gap-2"><Button variant="secondary" onClick={() => createTest('pre')} disabled={!!busy}>{t('preTest')}</Button><Button variant="secondary" onClick={() => createTest('post')} disabled={!!busy}>{t('postTest')}</Button></div></Card>}
    {assessments.map((assessment) => {
      const testAttempts = attempts.filter((attempt) => attempt.assessment_id === assessment.id);
      const mayClose = phase === 'assessment' && activeAssessmentId === assessment.id && !assessment.is_closed;
      return <section key={assessment.id} className="space-y-4 rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-bold">{t(assessment.kind === 'pre' ? 'preTest' : 'postTest')} · {t('version', { version: assessment.version })}</h3><Badge>{assessment.is_closed ? t('closed') : t('openForAnswers')}</Badge></div>
        {!locked && !assessment.is_closed && <QuestionBuilder key={`${assessment.id}:${assessment.questions.map((question) => question.id).join(',')}`} parentId={assessment.id} parentType="assessment" initialQuestions={assessment.questions} />}
        {mayClose && <Button onClick={async () => {
          setBusy(assessment.id); const result = await closeAssessmentAction({ assessmentId: assessment.id }); setBusy(null);
          showToast(result.ok ? 'success' : 'error', t(result.ok ? 'testClosed' : `errors.${result.error}`)); if (result.ok) router.refresh();
        }} disabled={busy === assessment.id}>{t('closeAssessment')}</Button>}
        {!resultsLocked && presentStudents.length > 0 && <section className="space-y-2 border-t border-slate-200 pt-4"><h4 className="font-semibold">{t('paperResults')}</h4>{presentStudents.map((student) => <ManualResultForm key={student.id} assessmentId={assessment.id} student={student} />)}</section>}
        {testAttempts.length > 0 && <section className="space-y-2 border-t border-slate-200 pt-4"><h4 className="font-semibold">{t('submittedAttempts')}</h4>{testAttempts.map((attempt) => <article key={attempt.id} className="space-y-2 rounded-xl bg-slate-50 p-3"><p className="font-semibold">{attempt.student_code} · {attempt.display_name} · {t(`submissionStatus.${attempt.status}`)}</p>
          {assessment.questions.map((question) => question.type === 'open' && <p key={question.id}>{question.body}: {attempt.answers[question.id] ?? '—'}</p>)}
          {attempt.score !== null && <p>{t('scoreLabel', { score: attempt.score })}</p>}
          {attempt.status === 'submitted' && !resultsLocked && assessment.questions.some((question) => question.type === 'open') && <OpenAnswerGradeForm submissionId={attempt.id} minimum={attempt.auto_score} />}
        </article>)}</section>}
      </section>;
    })}

    <section className="space-y-4 rounded-2xl border border-slate-200 p-4">
      <h3 className="text-xl font-bold">{t('individualTask')}</h3>
      <IndividualTaskForm sessionId={sessionId} task={task} locked={locked} />
      <div className="space-y-2"><h4 className="font-semibold">{t('completionRecords')}</h4>{presentStudents.map((student) => <TaskCompletionForm key={student.id} sessionId={sessionId} student={student} initial={completions.find((row) => row.student_id === student.id)} locked={resultsLocked} />)}</div>
    </section>
  </div>;
}

function ManualResultForm({ assessmentId, student }: { assessmentId: string; student: Student }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false); const requestId = useRef('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const fields = new FormData(form);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setBusy(true);
    const result = await recordManualAssessmentResultAction({ assessmentId, studentId: student.id, score: fields.get('score'), source: fields.get('source'), clientRequestId: requestId.current });
    setBusy(false); showToast(result.ok ? 'success' : 'error', t(result.ok ? 'resultSaved' : `errors.${result.error}`));
    if (result.ok) { requestId.current = ''; router.refresh(); }
  }
  return <form data-testid="manual-result-form" className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-4" onSubmit={submit}>
    <span className="self-center font-semibold">{student.code} · {student.display_name}</span>
    <label className="space-y-1"><span>{t('scoreOutOfTen')}</span><Input name="score" type="number" min="0" max="10" step="0.5" required /></label>
    <label className="space-y-1"><span>{t('resultSource')}</span><Select name="source"><option value="paper">{t('paper')}</option><option value="kahoot_manual">{t('kahootManual')}</option></Select></label>
    <Button variant="secondary" disabled={busy}>{t('saveResult')}</Button>
  </form>;
}

function OpenAnswerGradeForm({ submissionId, minimum }: { submissionId: string; minimum: number }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const score = new FormData(form).get('score'); setBusy(true);
    const result = await gradeAssessmentSubmissionAction({ submissionId, score }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'gradeSaved' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <form className="flex flex-wrap items-end gap-2" onSubmit={submit}><label><span className="sr-only">{t('scoreOutOfTen')}</span><Input name="score" type="number" min={minimum} max="10" step="0.5" required /></label><Button variant="secondary" disabled={busy}>{t('saveGrade')}</Button></form>;
}

function IndividualTaskForm({ sessionId, task, locked }: { sessionId: string; task: IndividualTask; locked: boolean }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const fields = new FormData(form); setBusy(true);
    const result = await saveIndividualTaskAction({ sessionId, title: fields.get('title'), instructions: fields.get('instructions'), requiredParts: fields.get('requiredParts') }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'taskSaved' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
    <label className="space-y-1"><span>{t('title')}</span><Input name="title" defaultValue={task?.title ?? ''} required disabled={locked} /></label>
    <label className="space-y-1"><span>{t('requiredParts')}</span><Input name="requiredParts" defaultValue={task?.required_parts ?? ''} disabled={locked} /></label>
    <label className="space-y-1 md:col-span-2"><span>{t('instructions')}</span><textarea className="min-h-24 w-full rounded-xl border border-slate-300 p-3" name="instructions" defaultValue={task?.instructions ?? ''} required disabled={locked} /></label>
    {!locked && <div><Button disabled={busy}>{t('saveTask')}</Button></div>}
  </form>;
}

function TaskCompletionForm({ sessionId, student, initial, locked }: { sessionId: string; student: Student; initial?: Completion; locked: boolean }) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    event.preventDefault(); const fields = new FormData(form); setBusy(true);
    const result = await saveIndividualTaskCompletionAction({ sessionId, records: [{ studentId: student.id, completed: fields.get('completed') === 'true', onTime: fields.get('onTime') === 'true' }] }); setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'completionSaved' : `errors.${result.error}`)); if (result.ok) router.refresh();
  }
  return <form className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-4" onSubmit={submit}>
    <span className="self-center font-semibold">{student.code} · {student.display_name}</span>
    <label className="space-y-1"><span>{t('completed')}</span><Select name="completed" defaultValue={initial?.completed ? 'true' : 'false'} disabled={locked}><option value="true">{t('yes')}</option><option value="false">{t('no')}</option></Select></label>
    <label className="space-y-1"><span>{t('onTime')}</span><Select name="onTime" defaultValue={initial?.on_time ? 'true' : 'false'} disabled={locked}><option value="true">{t('yes')}</option><option value="false">{t('no')}</option></Select></label>
    {!locked && <Button variant="secondary" disabled={busy}>{t('saveCompletion')}</Button>}
  </form>;
}
