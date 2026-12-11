import { expect, test } from '@playwright/test';

// AT-06 (SRS section 15): the supervisor report matches the source records,
// exports use student codes, and post-approval changes are audited.
//
// Fixture-gated like the other specs. Required live setup:
// - E2E_SUPERVISOR_EMAIL / E2E_SUPERVISOR_PASSWORD: an assigned supervisor.
// - E2E_CLASS_ID: a class assigned to that supervisor, with a finished
//   pre and post session containing present students and scores.
// - E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD (optional second test): the
//   teacher of a finished session in the same class.
const hasSupervisorFixture = Boolean(
  process.env.E2E_SUPERVISOR_EMAIL && process.env.E2E_SUPERVISOR_PASSWORD && process.env.E2E_CLASS_ID,
);
const hasTeacherFixture = Boolean(process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD);
const skipSupervisor = 'Set E2E_SUPERVISOR_EMAIL, E2E_SUPERVISOR_PASSWORD and E2E_CLASS_ID for the live AT-06 supervisor fixture.';
const skipTeacher = 'Set E2E_TEACHER_EMAIL and E2E_TEACHER_PASSWORD for the live AT-06 teacher export fixture.';

async function login(page: import('@playwright/test').Page, email: string, password: string, home: RegExp) {
  await page.goto('/ar/login');
  await page.getByLabel('البريد الإلكتروني').fill(email);
  await page.getByLabel('كلمة المرور').fill(password);
  await page.getByRole('button', { name: 'متابعة' }).click();
  await expect(page).toHaveURL(home);
}

test('AT-06: supervisor CSV export uses student codes and carries report metadata', async ({ page }) => {
  test.skip(!hasSupervisorFixture, skipSupervisor);
  await login(page, process.env.E2E_SUPERVISOR_EMAIL!, process.env.E2E_SUPERVISOR_PASSWORD!, /\/ar\/supervisor(?:\/|$)/);

  const response = await page.request.get(
    `/api/exports?format=csv&classId=${process.env.E2E_CLASS_ID}`,
  );
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body.charCodeAt(0)).toBe(0xfeff);
  expect(body).toContain('# generated_at:');
  expect(body).toContain('# filters:');
  expect(body).toMatch(/ST\d+/);
  // No personal names in exports: rows are keyed by student code only.
  expect(body).not.toContain('display_name');
});

test('AT-06: teacher of the class can also download the detailed CSV', async ({ page }) => {
  test.skip(!hasTeacherFixture || !process.env.E2E_CLASS_ID, skipTeacher);
  await login(page, process.env.E2E_TEACHER_EMAIL!, process.env.E2E_TEACHER_PASSWORD!, /\/ar\/teacher(?:\/|$)/);

  const response = await page.request.get(
    `/api/exports?format=csv&classId=${process.env.E2E_CLASS_ID}`,
  );
  expect(response.ok()).toBeTruthy();
  expect(await response.text()).toContain('student_code');
});

test('AT-06: unassigned export request is rejected', async ({ page }) => {
  test.skip(!hasSupervisorFixture, skipSupervisor);
  await login(page, process.env.E2E_SUPERVISOR_EMAIL!, process.env.E2E_SUPERVISOR_PASSWORD!, /\/ar\/supervisor(?:\/|$)/);

  const response = await page.request.get(
    '/api/exports?format=csv&classId=00000000-0000-4000-8000-000000000000',
    { failOnStatusCode: false },
  );
  expect([401, 403]).toContain(response.status());
});
