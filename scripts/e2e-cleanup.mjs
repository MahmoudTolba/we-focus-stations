import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Deletes everything created by scripts/e2e-setup.mjs (E2E-A/E2E-B classes,
// sessions created during journeys, storage objects, and e2e-* auth users).
// Safety: refuses to run unless the configured Supabase URL matches
// E2E_ALLOWED_SUPABASE_URL from .env.e2e — never run this against production.
const root = process.cwd();

function parseEnvFile(path) {
  const values = {};
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (match) values[match[1]] = match[2].replace(/^"|"$/g, '');
  }
  return values;
}

const e2eEnv = parseEnvFile(join(root, '.env.e2e'));
const localEnv = parseEnvFile(join(root, '.env.local'));
const actualUrl = localEnv.NEXT_PUBLIC_SUPABASE_URL || e2eEnv.E2E_SUPABASE_URL;
const allowedUrl = e2eEnv.E2E_ALLOWED_SUPABASE_URL;
const serviceKey = localEnv.SUPABASE_SERVICE_ROLE_KEY;
if (!allowedUrl || !actualUrl || actualUrl !== allowedUrl || !serviceKey) {
  process.stderr.write('Refusing cleanup: Supabase URL does not match E2E_ALLOWED_SUPABASE_URL (or service key missing).\n');
  process.exit(1);
}

const supabase = createClient(actualUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: classes } = await supabase.from('classes').select('id,name').in('name', ['E2E-A', 'E2E-B']);
const classIds = (classes ?? []).map((c) => c.id);
if (!classIds.length) {
  process.stdout.write('Nothing to clean: E2E classes not found.\n');
  process.exit(0);
}
const { data: sessions } = await supabase.from('sessions').select('id').in('class_id', classIds);
const sessionIds = (sessions ?? []).map((s) => s.id);

// Storage objects first (paths recorded on rows + per-session folders).
for (const bucket of ['evidence', 'activity-files']) {
  const paths = new Set();
  const table = bucket === 'evidence' ? 'evidence' : 'activity_files';
  if (sessionIds.length) {
    const { data: rows } = await supabase.from(table).select('storage_path').in('session_id', sessionIds);
    for (const row of rows ?? []) paths.add(row.storage_path);
    for (const sessionId of sessionIds) {
      const { data: objects } = await supabase.storage.from(bucket).list(sessionId, { limit: 1000 });
      for (const object of objects ?? []) paths.add(`${sessionId}/${object.name}`);
    }
  }
  if (paths.size) await supabase.storage.from(bucket).remove([...paths]);
}

// Dependency-safe row deletion by session, then by class.
const SESSION_TABLES = [
  'activity_submissions', 'activity_participation', 'submission_grades',
  'observations', 'redirections', 'qualitative_notes', 'evidence',
  'individual_task_completion', 'attendance', 'scores', 'submissions',
  'approvals', 'individual_tasks', 'join_codes', 'timer_events',
  // questions rows cascade from their activity/assessment below.
  'activity_files', 'assessments', 'activities',
  'group_members', 'rotations', 'groups', 'session_state',
];
if (sessionIds.length) {
  for (const table of SESSION_TABLES) {
    await supabase.from(table).delete().in('session_id', sessionIds);
  }
  const { error: auditError } = await supabase.from('audit_log').delete().in('session_id', sessionIds);
  if (auditError) process.stdout.write('Note: audit_log rows are append-only and were retained (session link cleared by FK).\n');
  await supabase.from('sessions').delete().in('id', sessionIds);
}
// Unlink anonymous student profiles first: profiles.student_id is unique and
// FK-restricts student deletion, and journey joins from earlier runs leave
// anonymous profiles linked to these students (email filter below misses them).
const { data: e2eStudents } = await supabase.from('students').select('id').in('class_id', classIds);
const e2eStudentIds = (e2eStudents ?? []).map((s) => s.id);
let linkedProfileIds = [];
if (e2eStudentIds.length) {
  const { data: linkedProfiles } = await supabase.from('profiles').select('id').in('student_id', e2eStudentIds);
  linkedProfileIds = (linkedProfiles ?? []).map((p) => p.id);
  if (linkedProfileIds.length) await supabase.from('profiles').delete().in('id', linkedProfileIds);
}
await supabase.from('students').delete().in('class_id', classIds);
await supabase.from('class_assignments').delete().in('class_id', classIds);
await supabase.from('classes').delete().in('id', classIds);

// Auth users with the e2e- prefix, plus the anonymous join identities whose
// profiles were unlinked above (their emails are not e2e-*).
let deletedUsers = 0;
for (let page = 1; page <= 20; page += 1) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) break;
  const targets = data.users.filter((user) => user.email?.startsWith('e2e-') || linkedProfileIds.includes(user.id));
  for (const user of targets) {
    const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
    if (!deleteError) deletedUsers += 1;
  }
  if (data.users.length < 1000) break;
}

process.stdout.write(`Cleanup done: classes=${classIds.length} sessions=${sessionIds.length} authUsersDeleted=${deletedUsers}\n`);
