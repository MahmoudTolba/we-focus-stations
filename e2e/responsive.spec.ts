import { expect, test } from '@playwright/test';

// Responsive guard (Task F): public pages must never scroll horizontally at
// phone/tablet/desktop widths, in either locale. No fixtures needed — these
// routes are public. Run with: npx playwright test e2e/responsive.spec.ts
const widths = [360, 768, 1280];
const paths = ['/', '/login', '/join', '/changelog'];

test('no horizontal overflow on public pages (ar/en × widths)', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  for (const locale of ['ar', 'en'] as const) {
    for (const path of paths) {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${locale}${path === '/' ? '' : path}`);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `${locale}${path} at ${width}px: scrollWidth ${overflow.scrollWidth} > innerWidth ${overflow.innerWidth}`,
        ).toBeLessThanOrEqual(overflow.innerWidth + 1);
      }
    }
  }
  expect(consoleErrors).toEqual([]);
});
