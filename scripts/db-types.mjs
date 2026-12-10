import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const executable = process.platform === 'win32' ? 'supabase.cmd' : 'supabase';
// Generate from the local Supabase stack so this command never connects to a remote project.
const result = spawnSync(executable, ['gen', 'types', 'typescript', '--local'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (result.status !== 0) {
  process.stderr.write(result.stderr ?? 'Supabase type generation failed.\n');
  process.exit(result.status ?? 1);
}
writeFileSync('src/types/database.ts', result.stdout, 'utf8');
