'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Card } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { activityAnswersSchema } from '../schemas';
import { submitActivityAnswersAction } from '../actions';
import { submitAssessmentAttemptAction } from '@/features/assessments/actions';
import { submitAssessmentSchema } from '@/features/assessments/schemas';
import type { Database } from '@/types/database';

type Question = { question_id: string; question_type: Database['public']['Enums']['question_type']; body: string; options: unknown; correct_answer: unknown; feedback: string | null; points: number };
type Activity = { id: string; station: Database['public']['Enums']['station_code']; title: string; instructions: string; materials: string; steps: string; safety_rules: string; external_url: string | null; kahoot_url: string | null };
type FileLink = { id: string; contentType: string; signedUrl: string };
type PracticeFeedback = { question_id: string; correct: boolean; feedback: string | null };

type Content =
  | { kind: 'waiting' | 'empty' }
  | { kind: 'movement'; activity: Activity }
  | { kind: 'individual_task'; task: { title: string; instructions: string; required_parts: string } }
  | { kind: 'activity'; activity: Activity; questions: Question[]; files: FileLink[] }
  | { kind: 'assessment'; assessment: { id: string; kind: 'pre' | 'post'; total_points: number; is_closed: boolean }; questions: Question[] };

function readOptions(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((option): option is string => typeof option === 'string') : [];
}
function questionsOf(content: Content): Question[] {
  return content.kind === 'activity' || content.kind === 'assessment' ? content.questions : [];
}
function answerLabel(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function StudentLearningContent({ sessionId, phaseKey }: { sessionId: string; phaseKey: string }) {
  const t = useTranslations('learning'); const { showToast } = useToast();
  const [content, setContent] = useState<Content>({ kind: 'waiting' });
  const [loadedKey, setLoadedKey] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [practiceFeedback, setPracticeFeedback] = useState<PracticeFeedback[]>([]);
  const requestId = useRef('');
  const loadKey = `${sessionId}:${phaseKey}`;

  useEffect(() => {
    let active = true;
    void fetch(`/api/student/session-content?sessionId=${encodeURIComponent(sessionId)}`, { cache: 'no-store' })
      .then(async (response) => response.ok ? await response.json() as Content : { kind: 'empty' as const })
      .then((next) => {
        if (!active) return;
        setContent(next);
        setAnswers(Object.fromEntries(questionsOf(next).map((question) => [question.question_id, ''])));
        setSubmitted(false);
        setPracticeFeedback([]);
        requestId.current = '';
        setLoadedKey(loadKey);
      })
      .catch(() => {
        if (active) { setContent({ kind: 'empty' }); setLoadedKey(loadKey); }
      });
    return () => { active = false; };
  }, [loadKey, sessionId]);

  // Capture form data synchronously before any await so a failure can retry
  // with the SAME client_request_id (NFR-04 idempotent submit).
  async function submit(event: FormEvent<HTMLFormElement>, target: 'activity' | 'assessment', targetId: string, currentQuestions: Question[]) {
    const form = event.currentTarget;
    event.preventDefault();
    if (busy || submitted) return;
    const answerValues = Object.fromEntries(
      currentQuestions.map((question) => [question.question_id, String(new FormData(form).get(question.question_id) ?? answers[question.question_id] ?? '')]),
    );
    if (!requestId.current) requestId.current = window.crypto.randomUUID();
    setBusy(true);
    try {
      if (target === 'activity') {
        const input = activityAnswersSchema.safeParse({ activityId: targetId, clientRequestId: requestId.current, answers: answerValues });
        if (!input.success) { showToast('error', t('errors.invalid_input')); return; }
        const result = await submitActivityAnswersAction(input.data);
        if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
        const feedback = Array.isArray(result.data.feedback) ? result.data.feedback as PracticeFeedback[] : [];
        setPracticeFeedback(feedback);
        showToast('success', result.data.score === null ? t('answerSavedForReview') : t('practiceGraded', { score: result.data.score }));
      } else {
        const input = submitAssessmentSchema.safeParse({ assessmentId: targetId, clientRequestId: requestId.current, answers: answerValues });
        if (!input.success) { showToast('error', t('errors.invalid_input')); return; }
        const result = await submitAssessmentAttemptAction(input.data);
        if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
        showToast('success', t('testSubmitted'));
      }
      setSubmitted(true);
      requestId.current = '';
    } catch {
      // Network/server failure: keep the same client_request_id so the
      // student's retry is idempotent (NFR-04).
      showToast('error', t('errors.save_failed'));
    } finally {
      setBusy(false);
    }
  }

  if (loadedKey !== loadKey) return <p role="status" className="text-sm text-muted">{t('loading')}</p>;
  if (content.kind === 'waiting' || content.kind === 'empty') return null;

  if (content.kind === 'movement') {
    const { activity } = content;
    return <Card className="space-y-3">
      <header><p className="text-sm font-semibold">{t('stations.movement')}</p><h2 className="text-2xl font-bold">{activity.title}</h2></header>
      <p className="whitespace-pre-wrap">{activity.instructions}</p>
      {activity.materials && <p><strong>{t('materials')}:</strong> <span className="whitespace-pre-wrap">{activity.materials}</span></p>}
      {activity.steps && <div><p><strong>{t('steps')}:</strong></p><p className="whitespace-pre-wrap">{activity.steps}</p></div>}
      {activity.safety_rules && <div><p><strong>{t('safetyRules')}:</strong></p><p className="whitespace-pre-wrap">{activity.safety_rules}</p></div>}
    </Card>;
  }

  if (content.kind === 'individual_task') {
    return <Card className="space-y-3"><h2 className="text-2xl font-bold">{content.task.title}</h2><p className="whitespace-pre-wrap">{content.task.instructions}</p>{content.task.required_parts && <p><strong>{t('requiredParts')}:</strong> {content.task.required_parts}</p>}</Card>;
  }

  if (content.kind === 'activity') {
    const { activity, questions } = content;
    return <Card className="space-y-5">
      <header><p className="text-sm font-semibold">{t(`stations.${activity.station}`)}</p><h2 className="text-2xl font-bold">{activity.title}</h2></header>
      <p className="whitespace-pre-wrap">{activity.instructions}</p>
      {activity.materials && <p><strong>{t('materials')}:</strong> {activity.materials}</p>}
      {activity.external_url && <a className="underline" href={activity.external_url} target="_blank" rel="noreferrer">{t('externalResource')}</a>}
      {activity.kahoot_url && <a className="ms-4 underline" href={activity.kahoot_url} target="_blank" rel="noreferrer">{t('openKahoot')}</a>}
      {content.files.map((file) => file.signedUrl && <p key={file.id}><a className="underline" href={file.signedUrl} target="_blank" rel="noreferrer">{file.contentType === 'application/pdf' ? t('openWorksheet') : t('openImage')}</a></p>)}
      {activity.station === 'writing' && <Button type="button" variant="secondary" onClick={() => window.print()}>{t('printWorksheet')}</Button>}
      {practiceFeedback.length > 0 && <div data-testid="practice-feedback" className="space-y-2">{practiceFeedback.map((item) => <p key={item.question_id} className="rounded-lg border p-3">{item.correct ? t('correct') : t('incorrect')}{item.feedback && ` · ${item.feedback}`}</p>)}</div>}
      {questions.length > 0 ? <AnswerForm questions={questions} answers={answers} setAnswers={setAnswers} busy={busy} submitted={submitted} submitLabel={t('submitAnswers')} closeLabel={null} assessmentClosed={false} onSubmit={(event) => submit(event, 'activity', activity.id, questions)} /> : <p>{t('activityPlaceholder')}</p>}
    </Card>;
  }

  if (content.kind !== 'assessment') return null;
  const { assessment, questions } = content;
  return <Card className="space-y-5">
    <header><p className="text-sm font-semibold">{assessment.kind === 'pre' ? t('preTest') : t('postTest')}</p><h2 className="text-2xl font-bold">{t('answerTest')}</h2></header>
    {assessment.is_closed && <div className="rounded-xl border-2 border-brand-800 p-4"><p className="font-bold">{t('answerKeyAvailable')}</p><p>{t('scoreOutOfTen')}: {assessment.total_points}</p></div>}
    <AnswerForm questions={questions} answers={answers} setAnswers={setAnswers} busy={busy} submitted={submitted} submitLabel={t('submitTest')} closeLabel={t('closed')} assessmentClosed={assessment.is_closed} onSubmit={(event) => submit(event, 'assessment', assessment.id, questions)} />
  </Card>;
}

function AnswerForm({ questions, answers, setAnswers, busy, submitted, submitLabel, closeLabel, assessmentClosed, onSubmit }: {
  questions: Question[]; answers: Record<string, string>; setAnswers: (next: Record<string, string>) => void;
  busy: boolean; submitted: boolean; submitLabel: string; closeLabel: string | null; assessmentClosed: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const t = useTranslations('learning');
  function optionLabel(option: string) { return option === 'true' ? t('true') : option === 'false' ? t('false') : option; }
  return <form className="space-y-4" onSubmit={onSubmit}>
    {questions.map((question, index) => {
      const key = answerLabel(question.correct_answer);
      return <fieldset key={question.question_id} className="space-y-2 rounded-xl border border-line p-4">
        <legend className="font-semibold">{index + 1}. {question.body} <span className="text-sm">({question.points})</span></legend>
        {question.question_type === 'open'
          ? <textarea aria-label={question.body} className="min-h-24 w-full rounded-xl border p-3" name={question.question_id} value={answers[question.question_id] ?? ''} onChange={(event) => setAnswers({ ...answers, [question.question_id]: event.target.value })} disabled={assessmentClosed || submitted} />
          : <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={question.body}>
              {readOptions(question.options).map((option) => {
                const selected = (answers[question.question_id] ?? '') === option;
                return <label
                  key={option}
                  className={`flex min-h-14 cursor-pointer items-center rounded-xl border-2 p-4 text-lg font-semibold focus-within:outline-2 focus-within:outline-brand-700 ${selected ? 'border-brand-700 bg-brand-50 text-brand-900 dark:bg-white/10 dark:text-brand-100' : 'border-line bg-surface hover:border-brand-600'} ${(assessmentClosed || submitted) ? 'pointer-events-none opacity-70' : ''}`}
                >
                  <input
                    type="radio"
                    name={question.question_id}
                    value={option}
                    className="sr-only"
                    checked={selected}
                    disabled={assessmentClosed || submitted}
                    onChange={(event) => setAnswers({ ...answers, [question.question_id]: event.target.value })}
                  />
                  {optionLabel(option)}
                </label>;
              })}
            </div>}
        {assessmentClosed && <p className="text-sm font-semibold">{t('correctAnswer')}: {key ? optionLabel(key) : t('manualReview')}</p>}
        {assessmentClosed && question.feedback && <p>{question.feedback}</p>}
      </fieldset>;
    })}
    {!assessmentClosed && <Button type="submit" data-testid="submit-learning" disabled={busy || submitted}>{busy ? t('saving') : submitted ? t('submitted') : submitLabel}</Button>}
    {assessmentClosed && closeLabel && <p className="font-semibold">{closeLabel}</p>}
  </form>;
}
