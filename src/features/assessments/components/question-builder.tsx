'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button, Input, Select } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { saveActivityQuestionsAction } from '@/features/activities/actions';
import { saveAssessmentQuestionsAction } from '../actions';
import type { Database } from '@/types/database';

type QuestionRow = Database['public']['Tables']['questions']['Row'];
type QuestionDraft = { type: 'mcq' | 'true_false' | 'open'; body: string; options: string[]; correct_answer: string | null; feedback: string; points: number };

function readOptions(value: QuestionRow['options']) {
  return Array.isArray(value) ? value.filter((option): option is string => typeof option === 'string') : [];
}
function readCorrectAnswer(value: QuestionRow['correct_answer']) {
  return typeof value === 'string' ? value : null;
}

export function QuestionBuilder({ parentId, parentType, initialQuestions }: {
  parentId: string; parentType: 'activity' | 'assessment'; initialQuestions: QuestionRow[];
}) {
  const t = useTranslations('learning'); const { showToast } = useToast(); const router = useRouter(); const [busy, setBusy] = useState(false);
  const [questions, setQuestions] = useState<QuestionDraft[]>(() => initialQuestions.map((question) => ({
    type: question.type, body: question.body, options: readOptions(question.options), correct_answer: readCorrectAnswer(question.correct_answer),
    feedback: question.feedback ?? '', points: question.points,
  })));
  function update(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((current) => current.map((question, itemIndex) => itemIndex === index ? { ...question, ...patch } : question));
  }
  async function save() {
    setBusy(true);
    const result = parentType === 'activity'
      ? await saveActivityQuestionsAction({ activityId: parentId, questions })
      : await saveAssessmentQuestionsAction({ assessmentId: parentId, questions });
    setBusy(false);
    showToast(result.ok ? 'success' : 'error', t(result.ok ? 'questionsSaved' : `errors.${result.error}`));
    if (result.ok) router.refresh();
  }
  const pointsTotal = questions.reduce((sum, question) => sum + Number(question.points || 0), 0);
  return <section className="space-y-4 rounded-xl border border-line p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-bold">{t('questionBuilder')}</h4>{parentType === 'assessment' && <p>{t('pointsTotal', { total: pointsTotal })}</p>}</div>
    {questions.map((question, index) => <fieldset key={index} className="grid gap-3 rounded-xl bg-surface-muted p-4 md:grid-cols-2">
      <legend className="font-semibold">{t('question')} {index + 1}</legend>
      <label className="space-y-1"><span>{t('questionType')}</span><Select value={question.type} onChange={(event) => {
        const type = event.target.value as QuestionDraft['type'];
        update(index, { type, options: type === 'true_false' ? ['true', 'false'] : type === 'open' ? [] : ['Option 1', 'Option 2'], correct_answer: type === 'open' ? null : type === 'true_false' ? 'true' : 'Option 1' });
      }}><option value="mcq">{t('mcq')}</option><option value="true_false">{t('trueFalse')}</option><option value="open">{t('open')}</option></Select></label>
      <label className="space-y-1"><span>{t('questionText')}</span><Input value={question.body} onChange={(event) => update(index, { body: event.target.value })} maxLength={1000} /></label>
      {question.type !== 'open' && <label className="space-y-1"><span>{t('optionsOnePerLine')}</span><textarea className="min-h-24 w-full rounded-xl border p-3" value={question.options.join('\n')} onChange={(event) => {
        const options = event.target.value.split('\n').map((item) => item.trim()).filter(Boolean);
        update(index, { options, correct_answer: options.includes(question.correct_answer ?? '') ? question.correct_answer : options[0] ?? null });
      }} /></label>}
      {question.type !== 'open' && <label className="space-y-1"><span>{t('correctAnswer')}</span><Select value={question.correct_answer ?? ''} onChange={(event) => update(index, { correct_answer: event.target.value })}>{question.options.map((option) => <option value={option} key={option}>{option === 'true' ? t('true') : option === 'false' ? t('false') : option}</option>)}</Select></label>}
      <label className="space-y-1"><span>{t('feedback')}</span><Input value={question.feedback} onChange={(event) => update(index, { feedback: event.target.value })} maxLength={1000} /></label>
      <label className="space-y-1"><span>{t('points')}</span><Input type="number" min="0" max="10" step="0.5" value={question.points} onChange={(event) => update(index, { points: Number(event.target.value) })} /></label>
      <Button variant="ghost" type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}>{t('removeQuestion')}</Button>
    </fieldset>)}
    <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 rounded-xl border border-line bg-surface/95 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:py-0 sm:backdrop-blur-0"><Button type="button" variant="secondary" onClick={() => setQuestions((current) => [...current, { type: 'mcq', body: '', options: ['Option 1', 'Option 2'], correct_answer: 'Option 1', feedback: '', points: parentType === 'assessment' ? 1 : 1 }])}>{t('addQuestion')}</Button><Button type="button" disabled={busy} onClick={save}>{busy ? t('saving') : t('saveQuestions')}</Button></div>
  </section>;
}
