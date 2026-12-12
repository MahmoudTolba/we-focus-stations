import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { hasJourneyFixtures, login, M, requiredEnv } from './journey/helpers';

// Task K join security (fixture-gated): rejoin, failure-only throttling and
// teacher connection reset. Requires:
// - migration 20261211270000 pushed (rejoin + failure-only throttle RPCs)
// - `npm run e2e:setup` fixtures (.env.e2e) and a running app
// Run: npx playwright test e2e/join-security.spec.ts --project=desktop-ar
// Note: all contexts deliberately share the default source IP (no x-real-ip
// overrides) to prove successful joins are never throttled.

const ar = M.ar;
const skip = () =>
  test.skip(!hasJourneyFixtures, 'Run npm run e2e:setup with a staging .env.local first (see docs/e2e-guide.md).');

let sessionId = '';
let joinCode = '';
const contexts: BrowserContext[] = [];

async function newStudentPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  contexts.push(context);
  return context.newPage();
}

async function joinAs(page: Page, studentCode: string): Promise<void> {
  await page.goto('/ar/join');
  await page.getByLabel(ar.join.sessionCode).fill(joinCode);
  await page.getByLabel(ar.join.studentCode).fill(studentCode);
  await page.getByRole('button', { name: ar.join.submit }).click();
  await page.waitForURL(new RegExp(`/ar/student\\?sessionId=${sessionId}`));
}

test.describe.serial('Join security (rejoin + throttling)', () => {
  test.afterAll(async () => {
    await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
  });

  test.beforeAll(async ({ browser }) => {
    skip();
    test.setTimeout(300_000);
    const teacher = await newStudentPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);

    await teacher.goto('/ar/teacher/sessions/new');
    await teacher.getByLabel(ar.planning.lessonTitle).fill(`E2E Join Security ${Date.now()}`);
    await teacher.getByLabel(ar.planning.class).selectOption({ label: 'E2E-A' });
    await teacher.getByLabel(ar.planning.measurementType).selectOption('pre');
    await teacher.getByRole('button', { name: ar.planning.createSession }).click();
    await teacher.waitForURL(/\/ar\/teacher\/sessions\/[0-9a-f-]{36}$/);
    sessionId = teacher.url().split('/').pop() ?? '';
    expect(sessionId).toMatch(/^[0-9a-f-]{36}$/);

    // All 20 present, balanced groups saved, session started, join code issued.
    for (let i = 1; i <= 20; i += 1) {
      const code = `ST${String(i).padStart(2, '0')}`;
      const row = teacher.locator('form').filter({ has: teacher.getByLabel(`${ar.planning.attendance} ${code}`) });
      await row.getByLabel(`${ar.planning.attendance} ${code}`).selectOption('present');
      await row.getByRole('button', { name: ar.planning.saveRow }).click();
      await expect(row.getByText(ar.planning.savedRow)).toBeVisible();
    }
    await teacher.locator('#groups').scrollIntoViewIfNeeded();
    await teacher.getByRole('button', { name: ar.planning.autoBalance }).click();
    await teacher.getByRole('button', { name: ar.planning.saveGroups }).click();
    await teacher.getByText(ar.planning.groupsSaved).waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
    await teacher.getByRole('button', { name: ar.planning.markReady }).click();
    await expect(teacher.getByText(ar.planning.statuses.ready).first()).toBeVisible({ timeout: 20_000 });
    await teacher.getByRole('button', { name: ar.planning.startSession }).click();
    await expect(teacher.getByText(ar.planning.statuses.running).first()).toBeVisible({ timeout: 20_000 });
    await teacher.getByRole('button', { name: ar.teacher.generate }).click();
    await expect(teacher.getByTestId('join-code-value')).toBeVisible();
    joinCode = (await teacher.getByTestId('join-code-value').textContent())?.trim() ?? '';
    expect(joinCode).toMatch(/^[A-Z0-9]{4,12}$/);
  });

  test('9 wrong attempts for one student code are throttled; another student is unaffected', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const page = await newStudentPage(browser);
    await page.goto('/ar/join');
    for (let attempt = 1; attempt <= 9; attempt += 1) {
      await page.getByLabel(ar.join.sessionCode).fill(joinCode);
      await page.getByLabel(ar.join.studentCode).fill('ST99');
      await page.getByRole('button', { name: ar.join.submit }).click();
      if (attempt < 9) {
        await expect(page.getByRole('alert')).toContainText(ar.join.invalid);
      }
    }
    await expect(page.getByRole('alert')).toContainText('محاولات كثيرة');
    // A different (valid) student code still joins from the same IP.
    await joinAs(page, 'ST01');
    await expect(page.getByTestId('student-current-station')).toBeVisible();
  });

  test('student rejoins from a fresh browser and lands on the same station; old device is told calmly', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const first = await newStudentPage(browser);
    await joinAs(first, 'ST01');
    const stationBefore = await first.getByTestId('student-current-station').textContent();

    const second = await newStudentPage(browser);
    await joinAs(second, 'ST01');
    await expect(second.getByTestId('student-current-station')).toHaveText(stationBefore ?? '');

    // The superseded device surfaces the calm localized message (poll-based guard).
    await expect(first.getByText(ar.student.deviceReplaced)).toBeVisible({ timeout: 30_000 });
  });

  test('20 students join from the same IP without being blocked', async ({ browser }) => {
    skip();
    test.setTimeout(300_000);
    for (let i = 2; i <= 20; i += 1) {
      const code = `ST${String(i).padStart(2, '0')}`;
      const page = await newStudentPage(browser);
      await joinAs(page, code);
      await expect(page.getByTestId('student-current-station')).toBeVisible();
    }
  });

  test('teacher resets a connection; the student can join cleanly again', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const teacher = await newStudentPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${sessionId}#connections`);
    const row = teacher.locator('#connections').getByText('ST01', { exact: true })
      .locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]');
    await row.getByRole('button', { name: ar.join.resetConnection }).click();
    await expect(teacher.getByText(ar.join.resetDone)).toBeVisible({ timeout: 20_000 });

    const page = await newStudentPage(browser);
    await joinAs(page, 'ST01');
    await expect(page.getByTestId('student-current-station')).toBeVisible();
  });
});
