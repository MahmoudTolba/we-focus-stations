import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Creates a pg_dump custom-format backup of the database named by the
// BACKUP_DATABASE_URL environment variable. The connection string is read
// from the environment only — never hard-coded, never logged.
// Usage: BACKUP_DATABASE_URL=postgres://... node scripts/backup.mjs
// Optional: BACKUP_DIR (default ./backups), PG_DUMP_BIN (default pg_dump).
const connectionString = process.env.BACKUP_DATABASE_URL;
if (!connectionString) {
  process.stderr.write('BACKUP_DATABASE_URL is not set. Refusing to run.\n');
  process.exit(1);
}

const backupDir = process.env.BACKUP_DIR || join(process.cwd(), 'backups');
mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const file = join(backupDir, `we-focus-${stamp}.dump`);
const pgDump = process.env.PG_DUMP_BIN || 'pg_dump';
if (spawnSync(pgDump, ['--version'], { encoding: 'utf8' }).status !== 0) {
  process.stderr.write(`pg_dump not found (looked for "${pgDump}"). Install PostgreSQL client tools.\n`);
  process.exit(1);
}

const result = spawnSync(pgDump, ['--format=custom', '--no-owner', '--file', file, connectionString], {
  encoding: 'utf8',
});
if (result.status !== 0) {
  process.stderr.write('pg_dump failed. Check BACKUP_DATABASE_URL and network access (details suppressed).\n');
  process.exit(result.status ?? 1);
}
if (!existsSync(file)) {
  process.stderr.write('pg_dump reported success but no file was created.\n');
  process.exit(1);
}
process.stdout.write(`Backup written: ${file} (${statSync(file).size} bytes)\n`);
