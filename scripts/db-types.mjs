import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const executable = process.platform === 'win32' ? 'supabase.cmd' : 'supabase';
// Generation requires a Supabase login (the project must be linked). It runs
// against the linked REMOTE project so the types match the pushed migrations.
const result = spawnSync(executable, ['gen', 'types', 'typescript', '--linked', '--schema', 'public'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (result.status !== 0) {
  process.stderr.write(result.stderr ?? 'Supabase type generation failed.\n');
  process.exit(result.status ?? 1);
}
// Strip any BOM and write UTF-8 without BOM (Node's 'utf8' never adds one).
const typescript = (result.stdout ?? '').replace(/^\uFEFF/, '');
// Safety check: refuse to overwrite the generated types with empty/garbage
// output (e.g. a CLI error printed to stdout).
if (!typescript.trim() || !typescript.startsWith('export type Json')) {
  process.stderr.write('Supabase type generation returned unexpected output; src/types/database.ts was not modified.\n');
  process.exit(1);
}
writeFileSync('src/types/database.ts', typescript, { encoding: 'utf8' });
