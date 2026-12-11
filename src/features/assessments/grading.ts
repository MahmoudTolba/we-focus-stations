export type GradeQuestion = {
  id: string;
  type: 'mcq' | 'true_false' | 'open';
  points: number;
  correctAnswer: string | null;
  feedback: string | null;
};

export type AttemptIdentity = { clientRequestId: string; studentId: string; targetId: string };
export type ExistingAttempt<T> = AttemptIdentity & { result: T };

export function gradeAttempt(questions: GradeQuestion[], answers: Record<string, string>, studentPresent: boolean) {
  if (!studentPresent) return { autoScore: null, score: null, feedback: [], status: 'absent' as const };
  const closedQuestions = questions.filter((question) => question.type !== 'open');
  const autoScore = closedQuestions.reduce((sum, question) => sum + (answers[question.id] === question.correctAnswer ? question.points : 0), 0);
  const feedback = closedQuestions.map((question) => ({
    questionId: question.id,
    correct: answers[question.id] === question.correctAnswer,
    feedback: question.feedback,
  }));
  const hasOpenQuestions = questions.some((question) => question.type === 'open');
  return { autoScore, score: hasOpenQuestions ? null : autoScore, feedback, status: hasOpenQuestions ? 'submitted' as const : 'graded' as const };
}

export type StudentQuestionRow = {
  question_id: string;
  question_type: string;
  body: string;
  options: unknown;
  correct_answer: unknown;
  feedback: string | null;
  points: number;
};

// Defense in depth on top of the database masking in
// get_current_student_questions: strip keys and feedback before any question
// row reaches the browser unless the test is closed (FR-16).
export function studentSafeQuestions<T extends StudentQuestionRow>(questions: readonly T[], revealKey: boolean): T[] {
  if (revealKey) return [...questions];
  return questions.map((question) => ({ ...question, correct_answer: null, feedback: null }) as T);
}

export function studentVisibleQuestion(question: GradeQuestion, assessmentClosed: boolean) {
  return {
    id: question.id,
    type: question.type,
    correctAnswer: assessmentClosed ? question.correctAnswer : null,
    feedback: assessmentClosed ? question.feedback : null,
  };
}

export function findIdempotentAttempt<T>(attempts: ExistingAttempt<T>[], identity: AttemptIdentity) {
  const existing = attempts.find((attempt) => attempt.clientRequestId === identity.clientRequestId);
  if (!existing) return { kind: 'new' as const };
  if (existing.studentId !== identity.studentId || existing.targetId !== identity.targetId) return { kind: 'conflict' as const };
  return { kind: 'existing' as const, result: existing.result };
}
