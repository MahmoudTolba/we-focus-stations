import { expect, test } from '@playwright/test';

const hasPlanningFixture = Boolean(process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD && process.env.E2E_CLASS_ID);

function sessionToken(cookies: { name: string; value: string }[]) {
  const base = cookies.find((cookie) => /^sb-.+-auth-token$/.test(cookie.name));
  const prefix = base?.name.replace(/-auth-token$/, '');
  const value = base ? cookies.filter((cookie) => cookie.name === base.name || cookie.name.startsWith(`${prefix}.`)).sort((a, b) => a.name.localeCompare(b.name)).map((cookie) => cookie.value).join('') : '';
  if (!value) return null;
  try {
    const decoded = value.startsWith('base64-') ? Buffer.from(value.slice(7), 'base64url').toString('utf8') : decodeURIComponent(value);
    const parsed: unknown = JSON.parse(decoded);
    if (parsed && typeof parsed === 'object' && 'access_token' in parsed && typeof parsed.access_token === 'string') return parsed.access_token;
  } catch { return null; }
  return null;
}

async function loginTeacher(page: import('@playwright/test').Page) {
  await page.goto('/en/login');
  await page.getByLabel('Email address').fill(process.env.E2E_TEACHER_EMAIL!);
  await page.getByLabel('Password').fill(process.env.E2E_TEACHER_PASSWORD!);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/en\/teacher(?:\/|$)/);
}

test('FR-02/03: teacher creates a session and sees balanced groups with the Latin-square rotation', async ({ page }) => {
  test.skip(!hasPlanningFixture, 'Set E2E_TEACHER_EMAIL, E2E_TEACHER_PASSWORD and E2E_CLASS_ID for the assigned class with 20 students.');
  await loginTeacher(page);
  await page.goto('/en/teacher/sessions/new');
  await page.getByLabel('Lesson title').fill(`Planning E2E ${Date.now()}`);
  await page.getByLabel('Date').fill(new Date().toISOString().slice(0, 10));
  await page.getByLabel('Class').selectOption(process.env.E2E_CLASS_ID!);
  await page.getByRole('button', { name: 'Create draft session' }).click();
  await expect(page).toHaveURL(/\/en\/teacher\/sessions\/[0-9a-f-]+$/i);

  await page.getByRole('button', { name: 'Balance groups automatically' }).click();
  await page.getByRole('button', { name: 'Save groups and rotation' }).click();
  await expect(page.getByText('7', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('6', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Digital (Round 1)', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Movement (Round 1)', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Written (Round 1)', { exact: false }).first()).toBeVisible();
});

test('FR-01: teacher cannot read students from an unassigned class through the API', async ({ page, context, request }) => {
  const hasOtherClass = hasPlanningFixture && Boolean(process.env.E2E_OTHER_CLASS_ID && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  test.skip(!hasOtherClass, 'Set E2E_OTHER_CLASS_ID to a class not assigned to the teacher and the Supabase public environment values.');
  await loginTeacher(page);
  const token = sessionToken(await context.cookies());
  expect(token).toBeTruthy();
  const response = await request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/students?class_id=eq.${process.env.E2E_OTHER_CLASS_ID}&select=id,code`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, authorization: `Bearer ${token}` },
  });
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual([]);
  const classResponse = await request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/classes?id=eq.${process.env.E2E_OTHER_CLASS_ID}&select=id`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, authorization: `Bearer ${token}` },
  });
  expect(classResponse.ok()).toBeTruthy();
  expect(await classResponse.json()).toEqual([]);
});
