import { expect, test } from '@playwright/test';

const hasTimerFixture = Boolean(
  process.env.E2E_TEACHER_EMAIL &&
  process.env.E2E_TEACHER_PASSWORD &&
  process.env.E2E_TIMER_SESSION_ID,
);

async function loginTeacher(page: import('@playwright/test').Page) {
  await page.goto('/en/login');
  await page.getByLabel('Email address').fill(process.env.E2E_TEACHER_EMAIL!);
  await page.getByLabel('Password').fill(process.env.E2E_TEACHER_PASSWORD!);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/en\/teacher(?:\/|$)/);
}

function clockSeconds(value: string) {
  const match = value.match(/^(\d+):(\d{2})$/);
  if (!match) throw new Error(`Unexpected timer value: ${value}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

test('AT-02: three groups visit each station once and timer state survives reload', async ({ page }) => {
  test.skip(!hasTimerFixture, 'Set E2E_TEACHER_EMAIL, E2E_TEACHER_PASSWORD and E2E_TIMER_SESSION_ID to a disposable ready session with 20 students, groups A/B/C (7/7/6), and its saved Latin-square rotations.');
  await loginTeacher(page);
  await page.goto(`/en/teacher/sessions/${process.env.E2E_TIMER_SESSION_ID}/run`);
  await page.getByRole('button', { name: 'Start timer' }).click();
  await expect(page.getByTestId('timer-remaining')).toHaveText(/^09:5\d$/);

  const expectations = [
    { group: 'Group A', size: '7 students', stations: ['Digital', 'Movement', 'Written'] },
    { group: 'Group B', size: '7 students', stations: ['Movement', 'Written', 'Digital'] },
    { group: 'Group C', size: '6 students', stations: ['Written', 'Digital', 'Movement'] },
  ];
  for (const expected of expectations) {
    const card = page.locator('article').filter({ hasText: expected.group });
    await expect(card).toContainText(expected.size);
    const rounds = (await card.getByRole('list').innerText()).split('\n');
    expect(rounds).toHaveLength(3);
    const stations = rounds.map((round) => round.replace(/^Round [1-3]:\s*/, ''));
    expect(stations).toEqual(expected.stations);
    expect(new Set(stations).size).toBe(3);
  }

  const beforeReload = clockSeconds(await page.getByTestId('timer-remaining').innerText());
  await page.reload();
  await expect(page.getByTestId('timer-remaining')).toBeVisible();
  await expect(page.getByText('Introduction and instructions')).toBeVisible();
  const afterReload = clockSeconds(await page.getByTestId('timer-remaining').innerText());
  expect(afterReload).toBeLessThanOrEqual(beforeReload);
  expect(afterReload).toBeGreaterThanOrEqual(beforeReload - 20);
});
