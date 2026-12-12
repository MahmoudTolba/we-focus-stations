import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Creates/reuses E2E test accounts + classes via the Supabase Admin API.
// Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local
// (server-side only). Generated passwords are written ONLY to .env.e2e
// (gitignored) and are never printed.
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

const localEnv = parseEnvFile(join(root, '.env.local'));
const url = localEnv.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = localEnv.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  process.stderr.write('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local. Aborting.\n');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

function strongPassword() {
  return `E2e-${randomBytes(24).toString('base64url')}-9x!`;
}

async function listAllUsers() {
  const users = [];
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error('listUsers failed');
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return users;
}

const ACCOUNTS = [
  { envKey: 'ADMIN', email: 'e2e-admin@e2e.test', role: 'admin', fullName: 'E2E Admin' },
  { envKey: 'TEACHER', email: 'e2e-teacher@e2e.test', role: 'teacher', fullName: 'E2E Teacher' },
  { envKey: 'TEACHER2', email: 'e2e-teacher2@e2e.test', role: 'teacher', fullName: 'E2E Teacher Two' },
  { envKey: 'OBSERVER', email: 'e2e-observer@e2e.test', role: 'observer', fullName: 'E2E Observer' },
  { envKey: 'SUPERVISOR', email: 'e2e-supervisor@e2e.test', role: 'supervisor', fullName: 'E2E Supervisor' },
];

const existing = await listAllUsers();
const credentials = {};
const profileIds = {};
for (const account of ACCOUNTS) {
  const password = strongPassword();
  const found = existing.find((user) => user.email?.toLowerCase() === account.email);
  let userId;
  if (found) {
    const { error } = await supabase.auth.admin.updateUserById(found.id, {
      password, email_confirm: true, user_metadata: { full_name: account.fullName },
    });
    if (error) { process.stderr.write(`Failed to update ${account.envKey} account.\n`); process.exit(1); }
    userId = found.id;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email, password, email_confirm: true, user_metadata: { full_name: account.fullName },
    });
    if (error || !data.user) { process.stderr.write(`Failed to create ${account.envKey} account.\n`); process.exit(1); }
    userId = data.user.id;
  }
  const { error: profileError } = await supabase.from('profiles')
    .update({ role: account.role, full_name: account.fullName, locale: 'ar' }).eq('id', userId);
  if (profileError) { process.stderr.write(`Failed to set profile for ${account.envKey} account.\n`); process.exit(1); }
  profileIds[account.envKey] = userId;
  credentials[account.envKey] = { email: account.email, password };
}

async function ensureClass(name, studentCount) {
  const { data: found } = await supabase.from('classes').select('id').eq('name', name).maybeSingle();
  let classId = found?.id;
  if (!classId) {
    const { data, error } = await supabase.from('classes').insert({ name, academic_year: '2026-2027' }).select('id').single();
    if (error || !data) { process.stderr.write('Failed to create class.\n'); process.exit(1); }
    classId = data.id;
  }
  const students = Array.from({ length: studentCount }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { class_id: classId, code: `ST${n}`, display_name: `E2E Student ${n}` };
  });
  const { error } = await supabase.from('students').upsert(students, { onConflict: 'class_id,code', ignoreDuplicates: true });
  if (error) { process.stderr.write('Failed to seed students.\n'); process.exit(1); }
  return classId;
}

const classAId = await ensureClass('E2E-A', 20);
const classBId = await ensureClass('E2E-B', 5);

const assignments = [
  { profile_id: profileIds.TEACHER, class_id: classAId, role: 'teacher' },
  { profile_id: profileIds.TEACHER2, class_id: classBId, role: 'teacher' },
  { profile_id: profileIds.OBSERVER, class_id: classAId, role: 'observer' },
  { profile_id: profileIds.SUPERVISOR, class_id: classAId, role: 'supervisor' },
  { profile_id: profileIds.SUPERVISOR, class_id: classBId, role: 'supervisor' },
].map((row) => ({ ...row, assigned_by: profileIds.ADMIN }));
const { error: assignError } = await supabase.from('class_assignments').upsert(assignments, { onConflict: 'profile_id,class_id' });
if (assignError) { process.stderr.write('Failed to assign staff to classes.\n'); process.exit(1); }

const lines = [
  '# Generated by scripts/e2e-setup.mjs — gitignored, never commit.',
  `E2E_SUPABASE_URL=${url}`,
  `E2E_ALLOWED_SUPABASE_URL=${url}`,
  `E2E_CLASS_A_ID=${classAId}`,
  `E2E_CLASS_B_ID=${classBId}`,
  `E2E_CLASS_A_NAME=E2E-A`,
  `E2E_CLASS_B_NAME=E2E-B`,
  ...ACCOUNTS.flatMap((account) => [
    `E2E_${account.envKey}_EMAIL=${credentials[account.envKey].email}`,
    `E2E_${account.envKey}_PASSWORD=${credentials[account.envKey].password}`,
  ]),
];
const outPath = join(root, '.env.e2e');
writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
process.stdout.write(`E2E accounts ready (${ACCOUNTS.length} users, 2 classes). Credentials written to ${outPath}\n`);
