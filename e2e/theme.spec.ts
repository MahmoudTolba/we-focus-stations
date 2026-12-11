import { expect, test } from '@playwright/test';

// Theme (Task E): no fixtures needed — the public landing pages carry the
// toggle. Verifies dark mode can be selected, persists across reload via the
// `theme` cookie + pre-paint script, and produces no hydration errors.
test('theme toggle persists dark mode without hydration errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  for (const locale of ['ar', 'en'] as const) {
    await page.goto(`/${locale}`);
    const html = page.locator('html');
    // Cycle system → light → dark until the dark class is applied (max 3 clicks).
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (await html.evaluate((el) => el.classList.contains('dark'))) break;
      await page.getByTestId('theme-toggle').click();
    }
    await expect(html).toHaveClass(/dark/);
    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === 'theme')?.value).toBe('dark');

    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await expect(page.getByTestId('theme-toggle')).toBeVisible();
  }

  const hydrationErrors = consoleErrors.filter((text) => /hydrat|did not match|server rendered/i.test(text));
  expect(hydrationErrors).toEqual([]);
});
