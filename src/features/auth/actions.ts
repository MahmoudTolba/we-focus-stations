'use server';

import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth';
import { staffRoles } from '@/lib/auth/authorization';
import type { ActionResult } from '@/types/action';
import {
  changePasswordSchema,
  assignmentSchema,
  createStaffSchema,
  joinCodeSchema,
  profileNameSchema,
  switchStudentSchema,
  joinSchema,
  loginSchema,
  updateStaffSchema,
} from './schemas';
import { consumeJoinAttempt } from './rate-limit';
import { logStaffCreateSupabaseError, mapStaffCreateError } from './error-mapping';

function validationFailure(error: z.ZodError): ActionResult<never> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? 'form');
    fields[field] ??= issue.message;
  }
  return { ok: false, error: { code: 'invalid_input', fields } };
}

function localeFor(input: unknown): 'ar' | 'en' {
  if (input && typeof input === 'object' && 'locale' in input && input.locale === 'en') return 'en';
  return 'ar';
}

export async function loginAction(input: unknown): Promise<ActionResult<{ destination: string }>> {
  const locale = localeFor(input);
  const parsed = loginSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error || !data.user) return { ok: false, error: { code: 'invalid_credentials' } };

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profileError || !profile || !staffRoles.includes(profile.role as (typeof staffRoles)[number])) {
    await supabase.auth.signOut();
    return { ok: false, error: { code: 'not_staff' } };
  }

  return { ok: true, data: { destination: `/${profile.role}` } };
}

export async function logoutAction(inputLocale: unknown): Promise<ActionResult<null>> {
  const parsed = z.enum(['ar', 'en']).safeParse(inputLocale);
  if (!parsed.success) return validationFailure(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) return { ok: false, error: { code: 'unexpected' } };
  return { ok: true, data: null };
}

export async function joinSessionAction(input: unknown): Promise<ActionResult<{ sessionId: string }>> {
  const locale = localeFor(input);
  const parsed = joinSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);

  let allowed: boolean;
  try {
    allowed = await consumeJoinAttempt();
  } catch {
    return { ok: false, error: { code: 'unexpected' } };
  }
  if (!allowed) return { ok: false, error: { code: 'rate_limited' } };

  // Check the supplied pair before creating an Auth identity. The database RPC rechecks it
  // atomically and is the only path that inserts a student participant under existing RLS.
  const admin = createAdminClient();
  const { data: joinCode, error: joinCodeError } = await admin
    .from('join_codes')
    .select('session_id, expires_at')
    .eq('code', parsed.data.joinCode)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (joinCodeError || !joinCode) return { ok: false, error: { code: 'invalid_join' } };

  const { data: session, error: sessionError } = await admin
    .from('sessions')
    .select('class_id, status')
    .eq('id', joinCode.session_id)
    .maybeSingle();
  if (sessionError || !session || !['ready', 'running'].includes(session.status)) {
    return { ok: false, error: { code: 'invalid_join' } };
  }
  const { data: student, error: studentError } = await admin
    .from('students')
    .select('id')
    .eq('class_id', session.class_id)
    .eq('code', parsed.data.studentCode)
    .maybeSingle();
  if (studentError || !student) return { ok: false, error: { code: 'invalid_join' } };

  const supabase = await createClient();
  const { data: currentAuth } = await supabase.auth.getUser();
  if (currentAuth.user) {
    const { data: profile, error: profileError } = await supabase.from('profiles').select('role,student_id')
      .eq('id', currentAuth.user.id).maybeSingle();
    if (profileError || !profile) return { ok: false, error: { code: 'unexpected' } };
    if (profile.role !== 'student') return { ok: false, error: { code: 'requires_logout' } };
    if (profile.student_id && profile.student_id !== student.id) return { ok: false, error: { code: 'already_joined' } };
  } else {
    const { data: authData, error: authError } = await supabase.auth.signInAnonymously();
    if (authError || !authData.user) return { ok: false, error: { code: 'unexpected' } };
  }

  const { error: participantError } = await supabase.rpc('join_session', {
    p_join_code: parsed.data.joinCode,
    p_student_code: parsed.data.studentCode,
  });
  if (participantError) {
    if (!currentAuth.user) await supabase.auth.signOut();
    return {
      ok: false,
      error: { code: participantError.code === 'P0001' ? 'rate_limited' : 'invalid_join' },
    };
  }
  return { ok: true, data: { sessionId: joinCode.session_id } };
}

export async function switchStudentAction(input: unknown): Promise<ActionResult<{ sessionId: string }>> {
  const locale = localeFor(input);
  const parsed = switchStudentSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireRole('student');

  let allowed: boolean;
  try {
    allowed = await consumeJoinAttempt();
  } catch {
    return { ok: false, error: { code: 'unexpected' } };
  }
  if (!allowed) return { ok: false, error: { code: 'rate_limited' } };

  type SwitchRpc = {
    rpc(name: 'switch_session_student', args: { p_auth_user_id: string; p_session_id: string; p_student_code: string }): Promise<{ error: { code?: string } | null }>;
  };
  const supabase = await createClient();
  const studentClient = supabase as unknown as SwitchRpc;
  const { error } = await studentClient.rpc('switch_session_student', {
    p_auth_user_id: user.id,
    p_session_id: parsed.data.sessionId,
    p_student_code: parsed.data.studentCode,
  });
  if (error) return { ok: false, error: { code: 'switch_failed' } };
  return { ok: true, data: { sessionId: parsed.data.sessionId } };
}

export async function changePasswordAction(input: unknown): Promise<ActionResult<null>> {
  const locale = localeFor(input);
  const parsed = changePasswordSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  await requireRole('admin', 'teacher', 'observer', 'supervisor');
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: { code: 'update_failed' } };
  return { ok: true, data: null };
}

export async function createStaffAction(input: unknown): Promise<ActionResult<null>> {
  const locale = localeFor(input);
  const parsed = createStaffSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  await requireRole('admin');
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (error) {
    logStaffCreateSupabaseError(error);
    return { ok: false, error: { code: mapStaffCreateError(error, 'configuration') } };
  }
  let createUserResult: Awaited<ReturnType<typeof admin.auth.admin.createUser>>;
  try {
    createUserResult = await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.temporaryPassword,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.fullName },
    });
  } catch (error) {
    logStaffCreateSupabaseError(error);
    return { ok: false, error: { code: mapStaffCreateError(error, 'auth_admin') } };
  }
  const { data, error } = createUserResult;
  if (error || !data.user) {
    const createError = error ?? { code: 'missing_user', status: null, message: 'Auth admin returned no user.' };
    logStaffCreateSupabaseError(createError);
    return { ok: false, error: { code: mapStaffCreateError(createError, 'auth_admin') } };
  }

  const supabase = await createClient();
  // Auth's on_auth_user_created_profile trigger creates this profile. UPDATE uses only the
  // authenticated admin's granted columns and avoids ON CONFLICT's table-level UPDATE need.
  const updateProfile = () => supabase.from('profiles').update({
    full_name: parsed.data.fullName,
    role: parsed.data.role,
    locale: parsed.data.accountLocale,
  }).eq('id', data.user.id).select('id').maybeSingle();
  let profileUpdateResult: Awaited<ReturnType<typeof updateProfile>>;
  try {
    profileUpdateResult = await updateProfile();
  } catch (error) {
    logStaffCreateSupabaseError(error);
    const { error: rollbackError } = await admin.auth.admin.deleteUser(data.user.id);
    if (rollbackError) logStaffCreateSupabaseError(rollbackError);
    return { ok: false, error: { code: mapStaffCreateError(error, 'profile_update') } };
  }
  const { data: updatedProfile, error: profileError } = profileUpdateResult;
  if (profileError || !updatedProfile) {
    const updateError = profileError ?? { code: 'profile_missing', status: null, message: 'Auth profile trigger did not create a profile.' };
    logStaffCreateSupabaseError(updateError);
    const { error: rollbackError } = await admin.auth.admin.deleteUser(data.user.id);
    if (rollbackError) logStaffCreateSupabaseError(rollbackError);
    return { ok: false, error: { code: mapStaffCreateError(updateError, 'profile_update') } };
  }
  return { ok: true, data: null };
}

export async function updateStaffAction(input: unknown): Promise<ActionResult<null>> {
  const locale = localeFor(input);
  const parsed = updateStaffSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  await requireRole('admin');
  const supabase = await createClient();
  const { data: updated, error } = await supabase.from('profiles').update({
    full_name: parsed.data.fullName,
    role: parsed.data.role,
    locale: parsed.data.accountLocale,
  }).eq('id', parsed.data.userId).in('role', [...staffRoles]).select('id').maybeSingle();
  if (error || !updated) return { ok: false, error: { code: 'update_failed' } };
  return { ok: true, data: null };
}

export async function assignUserToClassAction(input: unknown): Promise<ActionResult<null>> {
  const locale = localeFor(input);
  const parsed = assignmentSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const caller = await requireRole('admin');
  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase.from('profiles')
    .select('role').eq('id', parsed.data.userId).maybeSingle();
  if (profileError || !profile || !['teacher', 'observer', 'supervisor'].includes(profile.role)) {
    return { ok: false, error: { code: 'not_staff' } };
  }
  const { error } = await supabase.from('class_assignments').upsert({
    profile_id: parsed.data.userId,
    class_id: parsed.data.classId,
    role: profile.role,
    assigned_by: caller.id,
  }, { onConflict: 'profile_id,class_id' });
  if (error) return { ok: false, error: { code: 'assign_failed' } };
  return { ok: true, data: null };
}

/** Updates only the signed-in user's own profiles.full_name (RLS self-update + role-guard trigger). */
export async function updateMyProfileNameAction(input: unknown): Promise<ActionResult<null>> {
  const locale = localeFor(input);
  const parsed = profileNameSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireRole('admin', 'teacher', 'observer', 'supervisor', 'student');
  const supabase = await createClient();
  const { error } = await supabase.from('profiles')
    .update({ full_name: parsed.data.fullName })
    .eq('id', user.id);
  if (error) return { ok: false, error: { code: 'update_failed' } };
  return { ok: true, data: null };
}

export async function generateJoinCodeAction(input: unknown): Promise<ActionResult<{ code: string; expiresAt: string }>> {
  const locale = localeFor(input);
  const parsed = joinCodeSchema(locale).safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireRole('teacher');
  const supabase = await createClient();
  const { data: session, error: sessionError } = await supabase.from('sessions')
    .select('id,status').eq('id', parsed.data.sessionId).eq('teacher_id', user.id).maybeSingle();
  if (sessionError || !session || !['ready', 'running'].includes(session.status)) {
    return { ok: false, error: { code: 'session_unavailable' } };
  }

  const { randomBytes } = await import('node:crypto');
  const code = randomBytes(6).toString('hex').toUpperCase();
  const expiresAt = new Date(Date.now() + parsed.data.expiresInMinutes * 60_000).toISOString();
  const { error } = await supabase.from('join_codes').insert({
    session_id: session.id,
    code,
    expires_at: expiresAt,
    created_by: user.id,
  });
  if (error) return { ok: false, error: { code: 'join_code_failed' } };
  const { error: expireError } = await supabase.from('join_codes').update({ expires_at: new Date().toISOString() })
    .eq('session_id', session.id).neq('code', code).gt('expires_at', new Date().toISOString());
  if (expireError) {
    await supabase.from('join_codes').delete().eq('code', code).eq('created_by', user.id);
    return { ok: false, error: { code: 'join_code_failed' } };
  }
  return { ok: true, data: { code, expiresAt } };
}
