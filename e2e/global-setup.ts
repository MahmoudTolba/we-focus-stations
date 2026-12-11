import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Global setup: provision E2E accounts/classes via scripts/e2e-setup.mjs when a
// local service-role key is configured. Never fatal for no-fixture specs:
// fixture-gated tests skip themselves when env vars are absent.
// Set E2E_SETUP=0 to skip provisioning entirely.
export default async function globalSetup() {
  if (process.env.E2E_SETUP === '0') return;
  const envPath = join(process.cwd(), '.env.local');
  if (!existsSync(envPath)) return;
  const contents = readFileSync(envPath, 'utf8');
  if (!contents.includes('SUPABASE_SERVICE_ROLE_KEY=')) return;
  try {
    execFileSync('node', ['scripts/e2e-setup.mjs'], { cwd: process.cwd(), stdio: 'inherit' });
  } catch {
    console.warn('e2e-setup failed or was skipped; fixture-gated tests will skip.');
  }
}
