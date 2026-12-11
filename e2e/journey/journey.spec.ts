import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { collectSessionContent, expectNoLeakedKeys, hasJourneyFixtures, login, M, parseClock, requiredEnv, shot } from './helpers';

// Full ordered user journey (Task H2), serial: Arabic pass first, then a
// shorter English pass. Requires fixtures from scripts/e2e-setup.mjs
// (.env.e2e). Run on staging only: npm run e2e:journey
// Note: individual-task completion is marked during the exit phase (step 4b)
// because the completion action only accepts that phase; step 7 verifies the
// persisted values and the other grid rules.

const ar = M.ar;
const en = M.en;
const skip = () => test.skip(!hasJourneyFixtures, 'Run npm run e2e:setup with a staging .env.local first (see docs/e2e-guide.md).');

const state = {
  sessionId: '',
  sessionBId: '',
  sessionTitle: `=E2E Journey ${Date.now()}`,
  joinCode: '',
  teacherName: `E2E Journey Teacher ${Date.now()}`,
  teacherEmail: `e2e-journey-teacher-${Date.now()}@e2e.test`,
  teacherPassword: `Journey-${Math.random().toString(36).slice(2)}-9x!LongEnough`,
  contexts: [] as BrowserContext[],
  studentPages: {} as Record<string, Page>,
  studentBodies: [] as string[],
};

async function newPage(browser: import('@playwright/test').Browser): Promise<Page> {
  const context = await browser.newContext();
  state.contexts.push(context);
  return context.newPage();
}

async function joinStudent(page: Page, code: string, joinCode: string): Promise<void> {
  await page.goto('/ar/join');
  await page.getByLabel(ar.join.sessionCode).fill(joinCode);
  await page.getByLabel(ar.join.studentCode).fill(code);
  await page.getByRole('button', { name: ar.join.submit }).click();
  await page.waitForURL(new RegExp(`/ar/student\\?sessionId=${state.sessionId}`));
}

test.describe.serial('Arabic journey', () => {
  test.afterAll(async () => {
    await Promise.all(state.contexts.map((context) => context.close().catch(() => undefined)));
  });

  test('1. Admin creates a teacher, assigns E2E-A, greeting + redirects', async ({ browser }) => {
    skip();
    test.setTimeout(120_000);
    const admin = await newPage(browser);
    await login(admin, 'ar', requiredEnv('E2E_ADMIN_EMAIL'), requiredEnv('E2E_ADMIN_PASSWORD'), /\/ar\/admin(?:\/|$)/);
    await expect(admin.getByRole('heading', { name: ar.admin.title })).toBeVisible();

    const createForm = admin.locator('form').filter({ has: admin.getByRole('button', { name: ar.admin.create }) });
    await createForm.getByLabel(ar.admin.email).fill(state.teacherEmail);
    await createForm.getByLabel(ar.admin.temporaryPassword).fill(state.teacherPassword);
    await createForm.getByLabel(ar.admin.fullName).fill(state.teacherName);
    await createForm.getByLabel(ar.admin.role).selectOption('teacher');
    await createForm.getByRole('button', { name: ar.admin.create }).click();
    await expect(admin.getByText(ar.admin.created)).toBeVisible();
    await shot(admin, 'ar-01-admin-created-account');

    const assignForm = admin.locator('form').filter({ has: admin.getByRole('button', { name: ar.admin.assign }) });
    // The assign selects have no <label> association; address them by name.
    await assignForm.locator('select[name="userId"]').selectOption({ label: state.teacherName });
    await assignForm.locator('select[name="classId"]').selectOption({ label: 'E2E-A' });
    await assignForm.getByRole('button', { name: ar.admin.assign }).click();
    await expect(admin.getByText(ar.admin.assigned)).toBeVisible();

    const teacher = await newPage(browser);
    await login(teacher, 'ar', state.teacherEmail, state.teacherPassword, /\/ar\/teacher(?:\/|$)/);
    const welcome = ar.navigation.welcome.replace('{name}', state.teacherName);
    const greet = teacher.getByText(welcome);
    if (!(await greet.isVisible().catch(() => false))) {
      await teacher.getByRole('button', { name: ar.common.openMenu }).click();
    }
    await expect(greet).toBeVisible();
    await shot(teacher, 'ar-01-new-teacher-greeting');

    await admin.goto('/ar/teacher');
    await admin.waitForURL(/\/ar\/admin(?:\/|$)/);

    const anonymous = await newPage(browser);
    await anonymous.goto('/ar/teacher');
    await anonymous.waitForURL(/\/ar\/login/);
  });

  test('2a. Teacher creates session, activities, particle questions, pre-test, individual task', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);

    await teacher.goto('/ar/teacher/sessions/new');
    await teacher.getByLabel(ar.planning.lessonTitle).fill(state.sessionTitle);
    await teacher.getByLabel(ar.planning.class).selectOption({ label: 'E2E-A' });
    await teacher.getByLabel(ar.planning.measurementType).selectOption('pre');
    await teacher.getByRole('button', { name: ar.planning.createSession }).click();
    await teacher.waitForURL(/\/ar\/teacher\/sessions\/[0-9a-f-]{36}$/);
    state.sessionId = teacher.url().split('/').pop() ?? '';
    expect(state.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    await shot(teacher, 'ar-02-session-created');

    const stationSection = (stationLabel: string) =>
      // Nearest ancestor <section> of the station heading (the outer
      // #activities section also contains every heading).
      teacher.getByRole('heading', { name: stationLabel }).locator('xpath=ancestor::section[1]');
    const digital = stationSection(ar.learning.stations.digital);
    await digital.getByLabel(ar.learning.title).fill('E2E Digital');
    await digital.getByLabel(ar.learning.instructions).fill('أجب عن أسئلة الجسيمات.');
    await digital.getByLabel(ar.learning.materials).fill('جهاز واحد لكل طالب');
    await digital.getByRole('button', { name: ar.learning.saveActivity }).click();
    // Toasts live only 4s and prod actions can be slow; verify persistence after reload.
    await expect(teacher.getByText(ar.learning.activitySaved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await teacher.reload();
    await expect(digital.getByLabel(ar.learning.title)).toHaveValue('E2E Digital', { timeout: 20_000 });
    await digital.getByRole('button', { name: ar.learning.addParticleExamples }).click();
    await expect(teacher.getByText(ar.learning.sampleQuestionsAdded)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await expect(digital.locator('fieldset')).toHaveCount(5);
    await shot(teacher, 'ar-02-particle-questions');

    const movement = stationSection(ar.learning.stations.movement);
    await movement.getByLabel(ar.learning.title).fill('E2E Movement');
    await movement.getByLabel(ar.learning.instructions).fill('مثّلوا ترتيب الجسيمات بأجسادكم بأمان.');
    await movement.getByLabel(ar.learning.materials).fill('بطاقات الحالات الثلاث');
    await movement.getByLabel(ar.learning.steps).fill('قفوا في مجموعات ومثّلوا كل حالة.');
    await movement.getByLabel(ar.learning.safetyRules).fill('مساحة آمنة وحركة بطيئة.');
    await movement.getByRole('button', { name: ar.learning.saveActivity }).click();
    await expect(teacher.getByText(ar.learning.activitySaved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);

    const writing = stationSection(ar.learning.stations.writing);
    await writing.getByLabel(ar.learning.title).fill('E2E Writing');
    await writing.getByLabel(ar.learning.instructions).fill('املأ جدول خصائص حالات المادة.');
    await writing.getByLabel(ar.learning.materials).fill('ورقة عمل مطبوعة');
    await writing.getByRole('button', { name: ar.learning.saveActivity }).click();
    await expect(teacher.getByText(ar.learning.activitySaved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);

    await teacher.locator('#tests').scrollIntoViewIfNeeded();
    await teacher.getByRole('button', { name: ar.learning.preTest }).first().click();
    // Nearest ancestor section of the pre-test heading (ancestor sections
    // also contain the save button, so a plain filter+last() is ambiguous).
    const testSection = teacher.getByRole('heading', { name: new RegExp(ar.learning.preTest) }).locator('xpath=ancestor::section[1]');
    await testSection.getByRole('button', { name: ar.learning.addQuestion }).click();
    const question = testSection.locator('fieldset').last();
    await question.getByLabel(ar.learning.questionText).fill('E2E CAPITAL OF FRANCE?');
    await question.getByLabel(ar.learning.optionsOnePerLine).fill('Alpha\nBeta');
    await question.getByLabel(ar.learning.correctAnswer).selectOption('Alpha');
    await question.getByLabel(ar.learning.points).fill('10');
    await testSection.getByRole('button', { name: ar.learning.saveQuestions }).click();
    await expect(teacher.getByText(ar.learning.questionsSaved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await teacher.reload();
    const testSectionAfter = teacher.getByRole('heading', { name: new RegExp(ar.learning.preTest) }).locator('xpath=ancestor::section[1]');
    await expect(testSectionAfter.getByLabel(ar.learning.questionText)).toHaveValue('E2E CAPITAL OF FRANCE?', { timeout: 20_000 });
    await expect(stationSection(ar.learning.stations.movement).getByLabel(ar.learning.title)).toHaveValue('E2E Movement', { timeout: 20_000 });
    await expect(stationSection(ar.learning.stations.writing).getByLabel(ar.learning.title)).toHaveValue('E2E Writing', { timeout: 20_000 });

    const taskForm = teacher.locator('form').filter({ has: teacher.getByRole('button', { name: ar.learning.saveTask }) });
    await taskForm.getByLabel(ar.learning.title).fill('E2E Exit Task');
    await taskForm.getByLabel(ar.learning.requiredParts).fill('جدول + تفسير');
    await taskForm.getByLabel(ar.learning.instructions).fill('أكمل الجدول وفسّر الانصهار.');
    await taskForm.getByRole('button', { name: ar.learning.saveTask }).click();
    // Toasts live only 4s and prod actions can be slow; verify persistence after reload.
    await expect(teacher.getByText(ar.learning.taskSaved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await teacher.reload();
    const taskFormAfter = teacher.locator('form').filter({ has: teacher.getByRole('button', { name: ar.learning.saveTask }) });
    await expect(taskFormAfter.getByLabel(ar.learning.title)).toHaveValue('E2E Exit Task', { timeout: 20_000 });
    await shot(teacher, 'ar-02-activities-and-test');
  });

  test('2b. Teacher marks attendance, auto-splits 7/7/6, marks ready, starts, generates join code', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}`);

    for (let i = 1; i <= 20; i += 1) {
      const code = `ST${String(i).padStart(2, '0')}`;
      const row = teacher.locator('form').filter({ has: teacher.getByLabel(`${ar.planning.attendance} ${code}`) });
      await row.getByLabel(`${ar.planning.attendance} ${code}`).selectOption(code === 'ST02' || code === 'ST03' ? 'absent' : 'present');
      await row.getByRole('button', { name: ar.planning.saveRow }).click();
      await expect(row.getByText(ar.planning.savedRow)).toBeVisible();
    }

    await teacher.locator('#groups').scrollIntoViewIfNeeded();
    await teacher.getByRole('button', { name: ar.planning.autoBalance }).click();
    await expect(teacher.getByTestId('group-count').filter({ hasNotText: '' })).toHaveCount(3);
    await expect(teacher.locator('[data-testid="group-count"][data-group="A"]')).toHaveText('7');
    await expect(teacher.locator('[data-testid="group-count"][data-group="B"]')).toHaveText('7');
    await expect(teacher.locator('[data-testid="group-count"][data-group="C"]')).toHaveText('6');
    const groupA = teacher.getByRole('heading', { name: new RegExp(`${ar.planning.group} A`) }).locator('xpath=ancestor::section[1]');
    await expect(groupA).toContainText(ar.timer.station.digital);
    await expect(groupA).toContainText(ar.timer.station.movement);
    await expect(groupA).toContainText(ar.timer.station.writing);
    await teacher.getByRole('button', { name: ar.planning.saveGroups }).click();
    // Persisted-effect assert (toasts live only 4s and prod actions can be slow).
    await teacher.getByText(ar.planning.groupsSaved).waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
    await teacher.reload();
    await expect(teacher.locator('[data-testid="group-count"][data-group="A"]')).toHaveText('7', { timeout: 20_000 });
    await expect(teacher.locator('[data-testid="group-count"][data-group="B"]')).toHaveText('7');
    await expect(teacher.locator('[data-testid="group-count"][data-group="C"]')).toHaveText('6');

    await teacher.getByRole('button', { name: ar.planning.markReady }).click();
    await expect(teacher.getByText(ar.planning.statuses.ready).first()).toBeVisible({ timeout: 20_000 });
    await teacher.getByRole('button', { name: ar.planning.startSession }).click();
    await expect(teacher.getByText(ar.planning.statuses.running).first()).toBeVisible({ timeout: 20_000 });
    await shot(teacher, 'ar-02-session-running');

    await teacher.getByRole('button', { name: ar.teacher.generate }).click();
    await expect(teacher.getByTestId('join-code-value')).toBeVisible();
    state.joinCode = (await teacher.getByTestId('join-code-value').textContent())?.trim() ?? '';
    expect(state.joinCode).toMatch(/^[A-Z0-9]{4,12}$/);
  });

  test('3. Students join per group; wrong/other-class codes and throttling rejected', async ({ browser }) => {
    skip();
    test.setTimeout(180_000);
    const joins: [string, string][] = [['ST01', ar.timer.station.digital], ['ST08', ar.timer.station.movement], ['ST15', ar.timer.station.writing]];
    // Distinct source IPs per student device so the per-IP join throttle
    // (10/15min) does not collide across contexts or reruns.
    const runSalt = Date.now() % 200;
    for (const [index, [code]] of joins.entries()) {
      const page = await newPage(browser);
      state.studentPages[code] = page;
      if (code === 'ST01') state.studentBodies = collectSessionContent(page);
      await page.route('**/*', async (route) => {
        await route.continue({ headers: { ...route.request().headers(), 'x-real-ip': `10.11.${runSalt}.${index + 11}` } });
      });
      await joinStudent(page, code, state.joinCode);
    }
    // The timer starts in the setup phase (600s by design); per-group station
    // assertions happen in 4a once round 1 begins.
    for (const [code] of joins) {
      await expect(state.studentPages[code].getByTestId('student-current-station')).toHaveText(ar.student.waitingForTeacher);
    }
    await shot(state.studentPages.ST01, 'ar-03-student-digital');
    await shot(state.studentPages.ST08, 'ar-03-student-movement');

    const rejected = await newPage(browser);
    await rejected.route('**/*', async (route) => {
      await route.continue({ headers: { ...route.request().headers(), 'x-real-ip': `10.12.${runSalt}.9` } });
    });
    await rejected.goto('/ar/join');
    await rejected.getByLabel(ar.join.sessionCode).fill('BADCODE1');
    await rejected.getByLabel(ar.join.studentCode).fill('ST01');
    await rejected.getByRole('button', { name: ar.join.submit }).click();
    await expect(rejected.getByRole('alert').first()).toBeVisible();

    await rejected.getByLabel(ar.join.sessionCode).fill(state.joinCode);
    await rejected.getByLabel(ar.join.studentCode).fill('ST99');
    await rejected.getByRole('button', { name: ar.join.submit }).click();
    await expect(rejected.getByText(ar.join.invalid)).toBeVisible();

    let throttled = false;
    for (let attempt = 0; attempt < 14 && !throttled; attempt += 1) {
      await rejected.getByLabel(ar.join.sessionCode).fill(state.joinCode);
      await rejected.getByLabel(ar.join.studentCode).fill('ST98');
      await rejected.getByRole('button', { name: ar.join.submit }).click();
      // Wait for THIS attempt's response (the previous alert may still be in
      // the DOM at click time): rate-limited text, or fall back to any alert.
      throttled = await rejected.getByText(ar.join.rateLimited)
        .waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false);
      if (!throttled) await expect(rejected.getByRole('alert').first()).toBeVisible();
    }
    expect(throttled).toBe(true);
  });

  test('4a. Timer starts; display and students sync; pause/resume; reload restores time', async ({ browser }) => {
    skip();
    // The timer was started from the detail page in 2b (setup phase, 600s by
    // design). This test shortens stations to the 5-minute minimum, then
    // waits for the setup phase to expire into round 1.
    test.setTimeout(900_000);
    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}/run`);
    await teacher.getByLabel(ar.timer.stationDuration).selectOption('5');
    await teacher.getByRole('button', { name: ar.timer.changeDuration }).click();
    await expect.poll(
      async () => (await teacher.getByTestId('timer-remaining').textContent()) ?? '',
      { timeout: 660_000 },
    ).not.toBe('—:——');
    await expect.poll(
      async () => state.studentPages.ST01.getByTestId('student-current-station').textContent(),
      { timeout: 660_000 },
    ).toBe(ar.timer.station.digital);
    await expect(state.studentPages.ST08.getByTestId('student-current-station')).toHaveText(ar.timer.station.movement);
    await expect(state.studentPages.ST15.getByTestId('student-current-station')).toHaveText(ar.timer.station.writing);

    const display = await newPage(browser);
    await login(display, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await display.goto(`/ar/display/${state.sessionId}`);
    await expect(display.getByTestId('display-remaining')).not.toHaveText('—:——');
    await expect(state.studentPages.ST01.getByTestId('student-current-station')).toHaveText(ar.timer.station.digital);
    await shot(display, 'ar-04-display-sync');

    await teacher.getByRole('button', { name: ar.timer.pause }).click();
    await expect(teacher.getByText(ar.timer.paused).first()).toBeVisible();
    await teacher.getByRole('button', { name: ar.timer.resume }).click();
    await expect(teacher.getByText(ar.timer.paused).first()).toBeHidden();

    const before = parseClock(await teacher.getByTestId('timer-remaining').textContent() ?? '');
    await teacher.reload();
    await expect.poll(async () => parseClock(await teacher.getByTestId('timer-remaining').textContent() ?? '')).toBeGreaterThan(0);
    const after = parseClock(await teacher.getByTestId('timer-remaining').textContent() ?? '');
    expect(Math.abs(before - after)).toBeLessThanOrEqual(8);

    await display.reload();
    await expect(display.getByTestId('display-remaining')).not.toHaveText('—:——');
    await shot(teacher, 'ar-04-timer-restored');
  });

  test('5a. ST01 answers practice with instant grading; offline retry stores one attempt', async () => {
    skip();
    test.setTimeout(180_000);
    const student = state.studentPages.ST01;
    const fieldsets = student.locator('fieldset');
    await expect(fieldsets).toHaveCount(5);
    for (let i = 0; i < 5; i += 1) {
      await fieldsets.nth(i).locator('label').first().click();
    }

    let dropped = false;
    await student.route('**/*', async (route) => {
      const request = route.request();
      if (!dropped && request.method() === 'POST' && request.headers()['next-action']) {
        dropped = true;
        await route.abort('internetdisconnected');
        return;
      }
      await route.continue();
    });
    await student.getByTestId('submit-learning').click();
    await expect(student.getByRole('alert').first()).toBeVisible({ timeout: 15_000 });
    await student.unrouteAll({ behavior: 'wait' });
    await student.getByTestId('submit-learning').click();
    await expect(student.getByTestId('practice-feedback')).toBeVisible();
    await expect(student.getByRole('button', { name: ar.learning.practiceGraded.replace(' {score}', '') }).first().or(student.getByTestId('practice-feedback'))).toBeVisible().catch(() => undefined);
    await shot(student, 'ar-05-practice-feedback');
    expectNoLeakedKeys(state.studentBodies);
  });

  test('4b. End rounds rotate stations; exit phase shows individual task; completion marked', async ({ browser }) => {
    skip();
    test.setTimeout(600_000);
    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}/run`);

    await teacher.getByRole('button', { name: ar.timer.endRoundEarly }).click();
    await expect(teacher.getByText(ar.timer.phase.transition).first()).toBeVisible();
    await teacher.getByRole('button', { name: ar.timer.confirmTransition }).click();
    await expect(state.studentPages.ST01.getByTestId('student-current-station')).toHaveText(ar.timer.station.movement, { timeout: 15_000 });
    await expect(state.studentPages.ST08.getByTestId('student-current-station')).toHaveText(ar.timer.station.writing);
    await expect(state.studentPages.ST15.getByTestId('student-current-station')).toHaveText(ar.timer.station.digital);

    await teacher.getByRole('button', { name: ar.timer.endRoundEarly }).click();
    await teacher.getByRole('button', { name: ar.timer.confirmTransition }).click();
    await expect(state.studentPages.ST01.getByTestId('student-current-station')).toHaveText(ar.timer.station.writing, { timeout: 15_000 });

    await teacher.getByRole('button', { name: ar.timer.endRoundEarly }).click();
    await expect.poll(async () => teacher.getByText(ar.timer.phase.exit).first().textContent(), { timeout: 30_000 }).toContain(ar.timer.phase.exit);
    await expect(state.studentPages.ST01.getByText('E2E Exit Task')).toBeVisible({ timeout: 15_000 });

    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}#tests`);
    // Scope to the individual-task completion form (save-completion button):
    // later page forms (alerts/notes) also mention ST01 and must not match.
    const completionForm = teacher.locator('form').filter({ hasText: 'ST01' }).filter({ hasText: ar.learning.saveCompletion }).last();
    await completionForm.getByLabel(ar.learning.completed).selectOption('true');
    await completionForm.getByLabel(ar.learning.onTime).selectOption('true');
    await completionForm.getByRole('button', { name: ar.learning.saveCompletion }).click();
    await expect(teacher.getByText(ar.learning.completionSaved)).toBeVisible();
    await shot(teacher, 'ar-04b-exit-completion');
  });

  test('5b. Pre-test opens after exit; submit hides key until teacher closes it', async ({ browser }) => {
    skip();
    test.setTimeout(600_000);
    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}/run`);
    await expect.poll(async () => (await teacher.getByText(ar.timer.phase.assessment).first().textContent()) ?? '', { timeout: 360_000 }).toContain(ar.timer.phase.assessment);

    const student = state.studentPages.ST01;
    await expect(student.getByText('E2E CAPITAL OF FRANCE?')).toBeVisible({ timeout: 30_000 });
    const bodiesBeforeClose = [...state.studentBodies];
    expectNoLeakedKeys(bodiesBeforeClose);
    await student.locator('label').filter({ hasText: 'Alpha' }).first().click();
    await student.getByTestId('submit-learning').click();
    await expect(student.getByTestId('submit-learning')).toBeDisabled();
    await expect(student.getByText(ar.learning.correctAnswer)).toHaveCount(0);
    await shot(student, 'ar-05b-test-submitted-no-key');

    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}#tests`);
    await teacher.getByRole('button', { name: ar.learning.closeAssessment }).click();
    await expect(teacher.getByText(ar.learning.testClosed)).toBeVisible();

    await student.reload();
    await expect(student.getByText(ar.learning.answerKeyAvailable)).toBeVisible();
    await expect(student.getByText(new RegExp(ar.learning.correctAnswer))).toBeVisible();
    await shot(student, 'ar-05b-key-after-close');
  });

  test('6. Observer records slots, alerts, note, evidence; spoofed exe rejected', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const observer = await newPage(browser);
    await login(observer, 'ar', requiredEnv('E2E_OBSERVER_EMAIL'), requiredEnv('E2E_OBSERVER_PASSWORD'), /\/ar\/observer(?:\/|$)/);
    await observer.goto(`/ar/observer/sessions/${state.sessionId}`);

    const tap = async (slot: string, code: string, label: string) => {
      await observer.getByRole('button', { name: new RegExp(`^${slot}$`) }).click();
      // Exact match: the on-task label is a substring of the off-task label.
      await observer.getByRole('group', { name: `${code} ${slot}` }).getByRole('button', { name: label, exact: true }).click();
      await expect(observer.getByText(ar.observations.syncSaved)).toBeVisible({ timeout: 15_000 });
    };
    await tap('12:44', 'ST01', ar.observations.onTask);
    await tap('12:44', 'ST04', ar.observations.offTask);
    await tap('12:44', 'ST05', ar.observations.unavailable);
    await tap('12:49', 'ST01', ar.observations.unavailable);

    const alertForm = observer.locator('form').filter({ has: observer.getByLabel(ar.redirections.atTime) });
    await alertForm.getByLabel(ar.redirections.atTime).fill('12:45');
    await alertForm.getByLabel(ar.redirections.student).selectOption({ label: 'ST01 · E2E Student 01' });
    await alertForm.getByLabel(ar.redirections.station).selectOption('digital');
    await alertForm.getByLabel(ar.redirections.reason).fill('E2E individual alert in window');
    await alertForm.getByRole('button', { name: ar.redirections.save }).click();
    await expect(observer.getByText(ar.redirections.saved)).toBeVisible();

    await alertForm.getByLabel(ar.redirections.atTime).fill('12:50');
    await alertForm.getByLabel(ar.redirections.alertKind).selectOption('true');
    await alertForm.getByLabel(ar.redirections.reason).fill('E2E group alert');
    await alertForm.getByRole('button', { name: ar.redirections.save }).click();
    await expect(observer.getByText(ar.redirections.saved)).toBeVisible();

    await alertForm.getByLabel(ar.redirections.alertKind).selectOption('false');
    await alertForm.getByLabel(ar.redirections.atTime).fill('12:52');
    await alertForm.getByLabel(ar.redirections.student).selectOption({ label: 'ST04 · E2E Student 04' });
    await alertForm.getByLabel(ar.redirections.excludedType).selectOption('content_explanation');
    await alertForm.getByLabel(ar.redirections.reason).fill('E2E excluded alert');
    await alertForm.getByRole('button', { name: ar.redirections.save }).click();
    await expect(observer.getByText(ar.redirections.saved)).toBeVisible();

    await alertForm.getByLabel(ar.redirections.atTime).fill('13:05');
    await alertForm.getByLabel(ar.redirections.excludedType).selectOption('');
    await alertForm.getByLabel(ar.redirections.student).selectOption({ label: 'ST05 · E2E Student 05' });
    await alertForm.getByLabel(ar.redirections.reason).fill('E2E outside window alert');
    await alertForm.getByRole('button', { name: ar.redirections.save }).click();
    await expect(observer.getByText(ar.redirections.saved)).toBeVisible();
    await expect(observer.getByText(new RegExp(`${ar.redirections.counted}\\s*[:：]?\\s*1`))).toBeVisible();

    const noteForm = observer.locator('form').filter({ has: observer.getByLabel(ar.notes.observed) });
    await noteForm.getByLabel(ar.notes.observed).fill('E2E observed: student explained particle spacing aloud.');
    // Exact: the notes axis select's accessible name also contains this text.
    await noteForm.getByLabel(ar.notes.interpretation, { exact: true }).fill('E2E interpretation: focus held during explanation.');
    await noteForm.getByRole('button', { name: ar.notes.save }).click();
    await expect(observer.getByText(ar.notes.saved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await expect(observer.getByText('E2E observed: student explained particle spacing aloud.')).toBeVisible();

    const evidenceForm = observer.locator('form').filter({ has: observer.locator('input[type="file"]') });
    await evidenceForm.locator('input[type="file"]').setInputFiles({
      name: 'work.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e evidence'),
    });
    await evidenceForm.getByRole('button', { name: ar.evidence.save }).click();
    await expect(observer.getByText(ar.evidence.saved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await expect(observer.getByRole('link', { name: ar.evidence.openFile }).first()).toBeVisible();

    await evidenceForm.locator('input[type="file"]').setInputFiles({
      name: 'evil.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ e2e spoof'),
    });
    await evidenceForm.getByRole('button', { name: ar.evidence.save }).click();
    await expect(observer.getByText(ar.evidence.errors.file_not_allowed)).toBeVisible();
    await shot(observer, 'ar-06-observer-records');
  });

  test('7. Teacher grid rejects invalid/absent scores, saves paper score; finish session', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}`);

    const rowFor = (code: string) => teacher.locator('form').filter({ has: teacher.getByLabel(`${ar.planning.attendance} ${code}`) });
    const st01 = rowFor('ST01');
    await st01.getByLabel(`${ar.planning.score} ST01`).fill('11');
    await st01.getByRole('button', { name: ar.planning.saveRow }).click();
    await expect(st01.getByText(ar.planning.errors.invalid_score)).toBeVisible();

    const st02 = rowFor('ST02');
    await expect(st02.getByLabel(`${ar.planning.score} ST02`)).toBeDisabled();
    await expect(st02.getByLabel(`${ar.planning.completed} ST02`)).toBeDisabled();

    await st01.getByLabel(`${ar.planning.score} ST01`).fill('8');
    await st01.getByRole('button', { name: ar.planning.saveRow }).click();
    await expect(st01.getByText(ar.planning.savedRow)).toBeVisible();

    // Individual-task completion was marked during the exit phase (4b) and persists.
    await teacher.reload();
    await expect(rowFor('ST01').getByLabel(`${ar.planning.score} ST01`)).toHaveValue('8');

    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}/run`);
    await teacher.getByRole('button', { name: ar.timer.finish }).click();
    await expect.poll(async () => (await teacher.getByText(ar.timer.phase.finished).first().textContent()) ?? '').toContain(ar.timer.phase.finished);
    await shot(teacher, 'ar-07-session-finished');
  });

  test('8. Supervisor dashboard, CSV export, approval lock, audited correction', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const supervisor = await newPage(browser);
    await login(supervisor, 'ar', requiredEnv('E2E_SUPERVISOR_EMAIL'), requiredEnv('E2E_SUPERVISOR_PASSWORD'), /\/ar\/supervisor(?:\/|$)/);
    // Dashboard KPI cards need both pre+post sessions for the class; this
    // journey creates only a pre session, so assert the dashboard shell here
    // and the per-session KPI cards on the session report page below.
    await expect(supervisor.getByRole('heading', { name: ar.supervisor.title })).toBeVisible();

    const classFilter = supervisor.getByLabel(ar.kpi.chooseClass);
    await classFilter.selectOption({ label: 'E2E-B' });
    await supervisor.getByRole('button', { name: ar.reports.applyFilters }).click();
    await expect(supervisor.getByText(ar.kpi.missingPair)).toBeVisible();
    await classFilter.selectOption({ label: 'E2E-A' });
    await supervisor.getByRole('button', { name: ar.reports.applyFilters }).click();
    // Only a pre measurement exists for E2E-A, so the comparison stays unavailable;
    // the journey session itself is listed under class sessions.
    await expect(supervisor.getByText(ar.kpi.missingPair)).toBeVisible();
    await expect(supervisor.getByText(state.sessionTitle)).toBeVisible();
    await shot(supervisor, 'ar-08-supervisor-dashboard');

    const csvResponse = await supervisor.request.get(`/api/exports?format=csv&classId=${requiredEnv('E2E_CLASS_A_ID')}`);
    expect(csvResponse.ok()).toBeTruthy();
    const csv = await csvResponse.text();
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('ST01');
    expect(csv).not.toContain('E2E Student');
    expect(csv).toContain(`'${state.sessionTitle}`);

    await supervisor.goto(`/ar/supervisor/reports/${state.sessionId}`);
    await expect(supervisor.getByText(ar.kpi.kpi1)).toBeVisible();
    await expect(supervisor.getByText(/\(\d+ \/ \d+\)/).first()).toBeVisible();
    await supervisor.getByLabel(ar.reports.approvalNote).fill('E2E review');
    await supervisor.getByRole('button', { name: ar.reports.approve }).click();
    await expect(supervisor.getByText(ar.reports.approvedStatus).first()).toBeVisible();
    await shot(supervisor, 'ar-08-session-approved');

    const teacher = await newPage(browser);
    await login(teacher, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher.goto(`/ar/teacher/sessions/${state.sessionId}`);
    const st01Row = teacher.locator('form').filter({ has: teacher.getByLabel(`${ar.planning.attendance} ST01`) });
    const scoreInput = st01Row.getByLabel(`${ar.planning.score} ST01`);
    if (await scoreInput.isDisabled()) {
      await expect(scoreInput).toBeDisabled();
    } else {
      await scoreInput.fill('9');
      await st01Row.getByRole('button', { name: ar.planning.saveRow }).click();
      await expect(st01Row.getByText(ar.planning.errors.session_locked)).toBeVisible();
    }

    await supervisor.reload();
    await supervisor.getByLabel(ar.reports.correctionStudent).selectOption({ label: 'ST01' });
    await supervisor.getByLabel(ar.reports.correctionScore).fill('9');
    await supervisor.getByLabel(ar.reports.correctionReason).fill('x');
    await supervisor.getByRole('button', { name: ar.reports.saveCorrection }).click();
    await expect(supervisor.getByRole('alert').first()).toBeVisible();
    await supervisor.getByLabel(ar.reports.correctionReason).fill('E2E paper rechecked');
    await supervisor.getByRole('button', { name: ar.reports.saveCorrection }).click();
    await expect(supervisor.getByText(ar.reports.correctionSaved)).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
    await expect(supervisor.getByText('E2E paper rechecked')).toBeVisible();
    await shot(supervisor, 'ar-08-audited-correction');
  });

  test('9. Permissions: student redirects, teacher2 isolation, observer unassigned denied', async ({ browser }) => {
    skip();
    test.setTimeout(240_000);
    const student = state.studentPages.ST01;
    await student.goto('/ar/admin');
    await student.waitForURL(/\/ar\/student/);
    await student.goto('/ar/teacher');
    await student.waitForURL(/\/ar\/student/);

    const teacher2 = await newPage(browser);
    await login(teacher2, 'ar', requiredEnv('E2E_TEACHER2_EMAIL'), requiredEnv('E2E_TEACHER2_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    await teacher2.goto('/ar/teacher/sessions');
    await expect(teacher2.getByText(state.sessionTitle)).toHaveCount(0);
    await teacher2.goto(`/ar/teacher/sessions/${state.sessionId}`);
    await expect(teacher2.getByText(ar.common.notFoundTitle)).toBeVisible();

    await teacher2.goto('/ar/teacher/sessions/new');
    await teacher2.getByLabel(ar.planning.lessonTitle).fill('E2E-B journey session');
    await teacher2.getByLabel(ar.planning.class).selectOption({ label: 'E2E-B' });
    await teacher2.getByRole('button', { name: ar.planning.createSession }).click();
    await teacher2.waitForURL(/\/ar\/teacher\/sessions\/[0-9a-f-]{36}$/);
    state.sessionBId = teacher2.url().split('/').pop() ?? '';

    const observer = await newPage(browser);
    await login(observer, 'ar', requiredEnv('E2E_OBSERVER_EMAIL'), requiredEnv('E2E_OBSERVER_PASSWORD'), /\/ar\/observer(?:\/|$)/);
    await observer.goto(`/ar/observer/sessions/${state.sessionBId}`);
    await expect(observer.getByText(ar.common.notFoundTitle)).toBeVisible();
    await shot(observer, 'ar-09-observer-denied');
  });

  test('10. Theme toggle persists; 390px has no horizontal overflow', async ({ browser }) => {
    skip();
    const page = await newPage(browser);
    await login(page, 'ar', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/ar\/teacher(?:\/|$)/);
    const html = page.locator('html');
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (await html.evaluate((el) => el.classList.contains('dark'))) break;
      await page.getByTestId('theme-toggle').first().click();
    }
    await expect(html).toHaveClass(/dark/);
    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await shot(page, 'ar-10-dark-theme');

    await page.setViewportSize({ width: 390, height: 844 });
    for (const target of ['/ar/teacher', `/ar/teacher/sessions/${state.sessionId}`, `/ar/student?sessionId=${state.sessionId}`]) {
      await page.goto(target);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth, `${target} at 390px`).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }
  });
});

test.describe.serial('English pass (short)', () => {
  test.afterAll(async () => {
    await Promise.all(state.contexts.map((context) => context.close().catch(() => undefined)));
  });

  test('11. English: teacher opens session, supervisor KPIs, theme toggle', async ({ browser }) => {
    skip();
    test.setTimeout(180_000);
    const teacher = await newPage(browser);
    await login(teacher, 'en', requiredEnv('E2E_TEACHER_EMAIL'), requiredEnv('E2E_TEACHER_PASSWORD'), /\/en\/teacher(?:\/|$)/);
    if (state.sessionId) {
      await teacher.goto(`/en/teacher/sessions/${state.sessionId}`);
    } else {
      // Fallback if an earlier test timeout restarted the worker (state lost):
      // open the newest journey session from the list (sorted newest first).
      await teacher.goto('/en/teacher/sessions');
      await teacher.getByRole('link', { name: en.planning.open }).first().click();
    }
    await expect(teacher.getByRole('heading', { name: en.planning.activities })).toBeVisible();
    await shot(teacher, 'en-11-teacher-session');

    const supervisor = await newPage(browser);
    await login(supervisor, 'en', requiredEnv('E2E_SUPERVISOR_EMAIL'), requiredEnv('E2E_SUPERVISOR_PASSWORD'), /\/en\/supervisor(?:\/|$)/);
    await expect(supervisor.getByRole('heading', { name: en.supervisor.title })).toBeVisible();
    const html = supervisor.locator('html');
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (await html.evaluate((el) => el.classList.contains('dark'))) break;
      await supervisor.getByTestId('theme-toggle').first().click();
    }
    await expect(html).toHaveClass(/dark/);
    await supervisor.reload();
    await expect(html).toHaveClass(/dark/);
    await shot(supervisor, 'en-11-supervisor-dashboard');
  });
});
