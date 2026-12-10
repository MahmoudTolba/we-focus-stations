'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Button, Card, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { activityAnswersSchema } from '../schemas';
import { submitActivityAnswersAction } from '../actions';
import { submitAssessmentAttemptAction } from '@/features/assessments/actions';
import { submitAssessmentSchema } from '@/features/assessments/schemas';
import type { Database } from '@/types/database';

type Question = { question_id: string; question_type: Database['public']['Enums']['question_type']; body: string; options: unknown; correct_answer: unknown; feedback: string | null; points: number };
type Activity = { id: string; station: Database['public']['Enums']['station_code']; title: string; instructions: string; materials: string; external_url: string | null; kahoot_url: string | null };
type Content =
  | { kind: 'waiting' | 'empty' | 'movement' }
  | { kind: 'individual_task'; task: { title: string; instructions: string; required_parts: string } }
  | { kind: 'activity'; activity: Activity; questions: Question[]; files: { id: string; contentType: string; signedUrl: string }[] }
  | { kind: 'assessment'; assessment: { id: string; kind: 'pre' | 'post'; total_points: number; is_closed: boolean }; questions: Question[] };

function readOptions(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((option): option is string => typeof option === 'string') : [];
}
function answerText(value: unknown) { return typeof value === 'string' ? value : ''; }

export function StudentLearningContent({ sessionId, phaseKey }: { sessionId: string; phaseKey: string }) {
  const t = useTranslations('learning'); const { showToast } = useToast();
  const [content, setContent] = useState<Content>({ kind: 'waiting' }); const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [submitted, setSubmitted] = useState(false);
  const [practiceFeedback, setPracticeFeedback] = useState<{ question_id: string; correct: boolean; feedback: string | null }[]>([]);
  const requestId = useRef('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetch(`/api/student/session-content?sessionId=${encodeURIComponent(sessionId)}`, { cache: 'no-store' })
      .then(async (response) => response.ok ? await response.json() as Content : { kind: 'empty' as const })
      .then((next) => {
        if (!active) return;
        setContent(next);
        const questions = next.kind === 'activity' || next.kind === 'assessment' ? next.questions : [];
        setAnswers(Object.fromEntries(questions.map((question) => [question.question_id, ''])));
        setSubmitted(false); setPracticeFeedback([]); requestId.current = ''; setLoading(false);
      })
      .catch(() => { if (active) { setContent({ kind: 'empty' }); setLoading(false); } });
    return () => { active = false; };
  }, [phaseKey, sessionId]);

  async function submit(event: FormEvent<HTMLFormElement>, target: 'activity' | 'assessment', targetId: string) {
    const form = event.currentTarget;
    event.preventDefault();
    if (busy || submitted) return;
    if (!requestId.current) requestId.current = window.crypto.randomUUID();
    const answerValues = Object.fromEntries(Array.from(new FormData(form).entries()).map(([key, value]) => [key, String(value)]));
    setBusy(true);
    if (target === 'activity') {
      const input = activityAnswersSchema.safeParse({ activityId: targetId, clientRequestId: requestId.current, answers: answerValues });
      if (!input.success) { setBusy(false); showToast('error', t('errors.invalid_input')); return; }
      const result = await submitActivityAnswersAction(input.data);
      setBusy(false);
      if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
      const score = result.data.score;
      const feedback = Array.isArray(result.data.feedback) ? result.data.feedback : [];
      setPracticeFeedback(feedback as { question_id: string; correct: boolean; feedback: string | null }[]);
      showToast('success', score === null ? t('answerSavedForReview') : t('practiceGraded', { score }));
    } else {
      const input = submitAssessmentSchema.safeParse({ assessmentId: targetId, clientRequestId: requestId.current, answers: answerValues });
      if (!input.success) { setBusy(false); showToast('error', t('errors.invalid_input')); return; }
      const result = await submitAssessmentAttemptAction(input.data);
      setBusy(false);
      if (!result.ok) { showToast('error', t(`errors.${result.error}`)); return; }
      showToast('success', t('testSubmitted'));
    }
    setSubmitted(true); requestId.current = '';
    setAnswers(Object.fromEntries(questions.map((question) => [question.question_id, ''])));
    form.reset();
  }

  if (loading) return <p role="status" className="text-sm text-slate-600">{t('loading')}</p>;
  if (content.kind === 'waiting' || content.kind === 'empty') return null;
  if (content.kind === 'movement') return null;
  if (content.kind === 'individual_task') return <Card className="space-y-3"><h2 className="text-2xl font-bold">{content.task.title}</h2><p className="whitespace-pre-wrap">{content.task.instructions}</p>{content.task.required_parts && <p><strong>{t('requiredParts')}:</strong> {content.task.required_parts}</p>}</Card>;
  const isAssessment = content.kind === 'assessment';
  const questions = content.questions;
  const targetId = isAssessment ? content.assessment.id : content.activity.id;
  return <Card className="space-y-5">
    <header><p className="text-sm font-semibold">{isAssessment ? t(content.assessment.kind === 'pre' ? 'preTest' : 'postTest') : t(`stations.${content.activity.station}`)}</p><h2 className="text-2xl font-bold">{isAssessment ? t('answerTest') : content.activity.title}</h2></header>
    {!isAssessment && <><p className="whitespace-pre-wrap">{content.activity.instructions}</p>{content.activity.materials && <p><strong>{t('materials')}:</strong> {content.activity.materials}</p>}
      {content.activity.external_url && <a className="underline" href={content.activity.external_url} target="_blank" rel="noreferrer">{t('externalResource')}</a>}
      {content.activity.kahoot_url && <a className="ms-4 underline" href={content.activity.kahoot_url} target="_blank" rel="noreferrer">{t('openKahoot')}</a>}
      {content.files.map((file) => file.signedUrl && <p key={file.id}><a className="underline" href={file.signedUrl} target="_blank" rel="noreferrer">{file.contentType === 'application/pdf' ? t('openWorksheet') : t('openImage')}</a></p>)}
      {content.activity.station === 'writing' && <Button type="button" variant="secondary" onClick={() => window.print()}>{t('printWorksheet')}</Button>}
    </>}
    {isAssessment && content.assessment.is_closed && <div className="rounded-xl border-2 border-teal-800 p-4"><p className="font-bold">{t('answerKeyAvailable')}</p><p>{t('scoreOutOfTen')}: {content.assessment.total_points}</p></div>}
    {practiceFeedback.map((item) => <p key={item.question_id} className="rounded-lg border p-3">{item.correct ? t('correct') : t('incorrect')}{item.feedback && ` · ${item.feedback}`}</p>)}
    {questions.length > 0 ? <form className="space-y-4" onSubmit={(event) => submit(event, isAssessment ? 'assessment' : 'activity', targetId)}>
      {questions.map((question, index) => <fieldset key={question.question_id} className="space-y-2 rounded-xl border border-slate-200 p-4">
        <legend className="font-semibold">{index + 1}. {question.body} <span className="text-sm">({question.points})</span></legend>
        {question.question_type === 'open' ? <label className="block space-y-1"><span className="sr-only">{question.body}</span><textarea className="min-h-24 w-full rounded-xl border p-3" name={question.question_id} value={answers[question.question_id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.question_id]: event.target.value }))} disabled={isAssessment && content.assessment.is_closed} /></label> : <label className="block space-y-1"><span className="sr-only">{question.body}</span><Select name={question.question_id} value={answers[question.question_id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.question_id]: event.target.value }))} disabled={isAssessment && content.assessment.is_closed}><option value="">{t('chooseAnswer')}</option>{readOptions(question.options).map((option) => <option key={option} value={option}>{option === 'true' ? t('true') : option === 'false' ? t('false') : option}</option>)}</Select></label>}
        {isAssessment && content.assessment.is_closed && <p className="text-sm font-semibold">{t('correctAnswer')}: {answerText(question.correct_answer) || t('manualReview')}</p>}
        {question.feedback && isAssessment && content.assessment.is_closed && <p>{question.feedback}</p>}
      </fieldset>)}
      {!(isAssessment && content.assessment.is_closed) && <Button disabled={busy || submitted}>{busy ? t('saving') : submitted ? t('submitted') : isAssessment ? t('submitTest') : t('submitAnswers')}</Button>}
    </form> : !isAssessment && <p>{t('activityPlaceholder')}</p>}
  </Card>;
}
