import { expect, test } from '@playwright/test';

// NFR-05 initial concurrency scenario (staging only — never production):
// 20 students + teacher + observer + supervisor + display screen on one
// running session. The test joins 20 anonymous student browsers with the
// session join code, opens the staff/display screens, waits for realtime
// updates, and asserts every client stays on a live page without errors.
//
// Fixture-gated AND opt-in. To run against a staging environment:
//   1. Provision staging (separate Supabase project + deployment) with a
//      ready session, 20 students (ST01..ST20), groups and rotations set.
//   2. Export env vars:
//        E2E_ALLOW_LOAD=1
//        E2E_LOAD_BASE_URL=https://staging.example (optional; default localhost dev server from playwright.config)
//        E2E_LOAD_JOIN_CODE=...            (session join code)
//        E2E_LOAD_STUDENT_CODES=ST01,ST02,...,ST20
//        E2E_LOAD_SESSION_ID=<uuid>
//        E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD
//        E2E_OBSERVER_EMAIL / E2E_OBSERVER_PASSWORD
//        E2E_SUPERVISOR_EMAIL / E2E_SUPERVISOR_PASSWORD
//   3. npx playwright test e2e/load-session.spec.ts --workers=1
// Passwords are read from the environment only; do not commit them.
const studentCodes = (process.env.E2E_LOAD_STUDENT_CODES ?? '')
  .split(',').map((code) => code.trim()).filter(Boolean);
const hasLoadFixture = Boolean(
  process.env.E2E_ALLOW_LOAD === '1'
  && process.env.E2E_LOAD_JOIN_CODE
  && process.env.E2E_LOAD_SESSION_ID
  && studentCodes.length === 20
  && process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD
  && process.env.E2E_OBSERVER_EMAIL && process.env.E2E_OBSERVER_PASSWORD
  && process.env.E2E_SUPERVISOR_EMAIL && process.env.E2E_SUPERVISOR_PASSWORD,
);
const skipMessage = 'Load scenario is staging-only and fixture-gated: set E2E_ALLOW_LOAD=1 plus E2E_LOAD_* and staff credentials (see file header).';

async function login(page: import('@playwright/test').Page, email: string, password: string, home: RegExp) {
  await page.goto('/ar/login');
  await page.getByLabel('البريد الإلكتروني').fill(email);
  await page.getByLabel('كلمة المرور').fill(password);
  await page.getByRole('button', { name: 'متابعة' }).click();
  await expect(page).toHaveURL(home);
}

test('NFR-05 load: 20 students + staff + display stay live on one session', async ({ browser }) => {
  test.skip(!hasLoadFixture, skipMessage);
  test.setTimeout(240_000);

  const contexts = await Promise.all(studentCodes.map(async (code) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/ar/join');
    await page.getByLabel('رمز الحصة').fill(process.env.E2E_LOAD_JOIN_CODE!);
    await page.getByLabel('رمز الطالب').fill(code);
    await page.getByRole('button', { name: 'انضمام للحصة' }).click();
    await page.goto(`/ar/student?sessionId=${process.env.E2E_LOAD_SESSION_ID}`);
    return { context, page, errors };
  }));

  const staff = await Promise.all([
    { email: process.env.E2E_TEACHER_EMAIL!, password: process.env.E2E_TEACHER_PASSWORD!, home: /\/ar\/teacher(?:\/|$)/, url: `/ar/teacher/sessions/${process.env.E2E_LOAD_SESSION_ID}/run` },
    { email: process.env.E2E_OBSERVER_EMAIL!, password: process.env.E2E_OBSERVER_PASSWORD!, home: /\/ar\/observer(?:\/|$)/, url: `/ar/observer/sessions/${process.env.E2E_LOAD_SESSION_ID}` },
    { email: process.env.E2E_SUPERVISOR_EMAIL!, password: process.env.E2E_SUPERVISOR_PASSWORD!, home: /\/ar\/supervisor(?:\/|$)/, url: '/ar/supervisor' },
  ].map(async (account) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await login(page, account.email, account.password, account.home);
    await page.goto(account.url);
    return { context, page };
  }));

  const displayContext = await browser.newContext();
  const displayPage = await displayContext.newPage();
  await displayPage.goto(`/ar/display/${process.env.E2E_LOAD_SESSION_ID}`);
  await expect(displayPage.getByTestId('display-remaining')).toBeVisible();

  // Hold all 24 clients on the live session, then verify no page errors and
  // every student still sees their live session page.
  await Promise.all(contexts.map(({ page }) => page.waitForTimeout(15_000)));
  for (const { page, errors } of contexts) {
    await expect(page).toHaveURL(/\/ar\/student\?sessionId=/);
    expect(errors).toEqual([]);
  }
  for (const { page } of staff) await expect(page.locator('body')).toBeVisible();
  await expect(displayPage.getByTestId('display-remaining')).toBeVisible();

  await Promise.all([...contexts, ...staff].map(({ context }) => context.close()));
  await displayContext.close();
});
