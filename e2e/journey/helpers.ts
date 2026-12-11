import type { Page } from '@playwright/test';
import ar from '../../src/messages/ar.json';
import en from '../../src/messages/en.json';

export type Locale = 'ar' | 'en';
export const M = { ar, en } as const;

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var ${name} (run npm run e2e:setup first).`);
  return value;
}

export const hasJourneyFixtures = Boolean(
  process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD
  && process.env.E2E_TEACHER_EMAIL && process.env.E2E_TEACHER_PASSWORD
  && process.env.E2E_TEACHER2_EMAIL && process.env.E2E_TEACHER2_PASSWORD
  && process.env.E2E_OBSERVER_EMAIL && process.env.E2E_OBSERVER_PASSWORD
  && process.env.E2E_SUPERVISOR_EMAIL && process.env.E2E_SUPERVISOR_PASSWORD
  && process.env.E2E_CLASS_A_ID && process.env.E2E_CLASS_B_ID,
);

export async function login(page: Page, locale: Locale, email: string, password: string, home: RegExp): Promise<void> {
  const l = M[locale].login;
  await page.goto(`/${locale}/login`);
  await page.getByLabel(l.email).fill(email);
  await page.getByLabel(l.password).fill(password);
  await page.getByRole('button', { name: l.submit }).click();
  await page.waitForURL(home);
}

export async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `test-results/journey/${name}.png` });
}

export function parseClock(text: string): number {
  const match = text.trim().match(/^(\d+):(\d{2})$/);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Collects student session-content response bodies (for key-leak asserts). */
export function collectSessionContent(page: Page): string[] {
  const bodies: string[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/api/student/session-content')) {
      void response.text().then((text) => bodies.push(text)).catch(() => undefined);
    }
  });
  return bodies;
}

/** Asserts no non-null correct_answer was ever sent in the collected bodies. */
export function expectNoLeakedKeys(bodies: string[]): void {
  for (const body of bodies) {
    let parsed: unknown;
    try { parsed = JSON.parse(body); } catch { continue; }
    const questions = (parsed as { questions?: { correct_answer?: unknown }[] }).questions;
    for (const question of questions ?? []) {
      if (question.correct_answer != null) {
        throw new Error('Answer key leaked in a student network response before the test closed.');
      }
    }
  }
}
