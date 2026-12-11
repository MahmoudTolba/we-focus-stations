import { expect, test } from '@playwright/test';

// AT-03 (SRS section 15): a student's closed answers are graded by the key and
// a paper result is saved manually by the teacher.
//
// Fixture-gated like auth-at01.spec.ts: both tests skip unless the env vars
// below point at a live session prepared as follows:
// - E2E_SESSION_ID: a running session whose digital station is the current
//   round for E2E_STUDENT_CODE's group (so the student sees practice questions).
// - E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD: the session's teacher, with a
//   pre/post test created and the student marked present (paper entry is
//   refused for absent students).
const hasStudentFixture = Boolean(process.env.E2E_JOIN_CODE && process.env.E2E_STUDENT_CODE && process.env.E2E_SESSION_ID);
const hasTeacherFixture = Boolean(process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD && process.env.E2E_SESSION_ID);
const skipStudent = 'Set E2E_JOIN_CODE, E2E_STUDENT_CODE and E2E_SESSION_ID for the live AT-03 student fixture (running session at the digital station for this student).';
const skipTeacher = 'Set E2E_TEACHER_EMAIL, E2E_TEACHER_PASSWORD and E2E_SESSION_ID for the live AT-03 teacher fixture (session teacher, test created, student present).';

test('AT-03: student digital answers are auto-graded with instant feedback', async ({ page }) => {
  test.skip(!hasStudentFixture, skipStudent);
  await page.goto('/ar/join');
  await page.getByLabel('رمز الحصة').fill(process.env.E2E_JOIN_CODE!);
  await page.getByLabel('رمز الطالب').fill(process.env.E2E_STUDENT_CODE!);
  await page.getByRole('button', { name: 'انضمام للحصة' }).click();
  await expect(page).toHaveURL(/\/ar\/student\?/);

  await page.goto(`/ar/student?sessionId=${process.env.E2E_SESSION_ID}`);
  const selects = page.locator('select');
  await expect(page.getByTestId('submit-learning')).toBeVisible();
  const count = await selects.count();
  expect(count, 'practice questions should render as answer selects').toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const options = await selects.nth(index).locator('option').count();
    if (options > 1) await selects.nth(index).selectOption({ index: 1 });
  }
  await page.getByTestId('submit-learning').click();

  const feedback = page.getByTestId('practice-feedback');
  await expect(feedback).toBeVisible();
  await expect(feedback).toContainText(/صحيحة|حاول مرة أخرى/);
  await expect(page.getByTestId('submit-learning')).toBeDisabled();
});

test('AT-03: teacher saves a paper result manually', async ({ page }) => {
  test.skip(!hasTeacherFixture, skipTeacher);
  await page.goto('/ar/login');
  await page.getByLabel('البريد الإلكتروني').fill(process.env.E2E_TEACHER_EMAIL!);
  await page.getByLabel('كلمة المرور').fill(process.env.E2E_TEACHER_PASSWORD!);
  await page.getByRole('button', { name: 'متابعة' }).click();
  await expect(page).toHaveURL(/\/ar\/teacher(?:\/|$)/);

  await page.goto(`/ar/teacher/sessions/${process.env.E2E_SESSION_ID}`);
  const form = page.getByTestId('manual-result-form').first();
  await expect(form).toBeVisible();
  await form.locator('input[type="number"]').fill('7');
  await form.getByRole('button', { name: 'حفظ النتيجة' }).click();
  await expect(page.getByText('تم حفظ النتيجة.')).toBeVisible();
});
