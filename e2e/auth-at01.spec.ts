import { expect, test } from '@playwright/test';

const hasStudentFixture = Boolean(process.env.E2E_JOIN_CODE && process.env.E2E_STUDENT_CODE && process.env.E2E_OTHER_STUDENT_ID && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const hasTeacherFixture = Boolean(process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD);

function sessionToken(cookies: { name: string; value: string }[]) {
  const base = cookies.find((cookie) => /^sb-.+-auth-token$/.test(cookie.name));
  const prefix = base?.name.replace(/-auth-token$/, '');
  const value = base ? cookies.filter((cookie) => cookie.name === base.name || cookie.name.startsWith(`${prefix}.`))
    .sort((a, b) => a.name.localeCompare(b.name)).map((cookie) => cookie.value).join('') : '';
  if (!value) return null;
  try {
    const decoded = value.startsWith('base64-') ? Buffer.from(value.slice(7), 'base64url').toString('utf8') : decodeURIComponent(value);
    const parsed: unknown = JSON.parse(decoded);
    if (parsed && typeof parsed === 'object' && 'access_token' in parsed && typeof parsed.access_token === 'string') return parsed.access_token;
  } catch { return null; }
  return null;
}

test('AT-01: joined student cannot enter staff pages or read another student', async ({ page, context, request }) => {
  test.skip(!hasStudentFixture, 'Set E2E_JOIN_CODE, E2E_STUDENT_CODE, E2E_OTHER_STUDENT_ID and Supabase public env values for the live AT-01 student fixture.');
  await page.goto('/ar/join');
  await page.getByLabel('رمز الحصة').fill(process.env.E2E_JOIN_CODE!);
  await page.getByLabel('رمز الطالب').fill(process.env.E2E_STUDENT_CODE!);
  await page.getByRole('button', { name: 'انضمام للحصة' }).click();
  await expect(page).toHaveURL(/\/ar\/student\?/);

  await page.goto('/ar/admin');
  await expect(page).toHaveURL(/\/ar\/student(?:\?|$)/);
  await page.goto('/ar/teacher');
  await expect(page).toHaveURL(/\/ar\/student(?:\?|$)/);

  const token = sessionToken(await context.cookies());
  expect(token, 'Supabase SSR access token should be available after student join').toBeTruthy();
  const response = await request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/students?id=eq.${process.env.E2E_OTHER_STUDENT_ID}&select=id`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, authorization: `Bearer ${token}` },
  });
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual([]);
});

test('AT-01: teacher cannot enter administration', async ({ page }) => {
  test.skip(!hasTeacherFixture, 'Set E2E_TEACHER_EMAIL and E2E_TEACHER_PASSWORD for the live AT-01 teacher fixture.');
  await page.goto('/ar/login');
  await page.getByLabel('البريد الإلكتروني').fill(process.env.E2E_TEACHER_EMAIL!);
  await page.getByLabel('كلمة المرور').fill(process.env.E2E_TEACHER_PASSWORD!);
  await page.getByRole('button', { name: 'متابعة' }).click();
  await expect(page).toHaveURL(/\/ar\/teacher(?:\/|$)/);
  await page.goto('/ar/admin');
  await expect(page).toHaveURL(/\/ar\/teacher(?:\/|$)/);
});
