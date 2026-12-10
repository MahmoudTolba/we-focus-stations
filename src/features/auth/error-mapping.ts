export type StaffCreateErrorCode =
  | 'email_exists'
  | 'weak_password'
  | 'service_configuration'
  | 'permission_denied'
  | 'create_failed';

export type StaffCreateErrorStage = 'configuration' | 'auth_admin' | 'profile_update';

type SupabaseErrorShape = {
  code?: unknown;
  status?: unknown;
  message?: unknown;
};

function errorShape(error: unknown): SupabaseErrorShape {
  return error && typeof error === 'object' ? error as SupabaseErrorShape : {};
}

export function mapStaffCreateError(error: unknown, stage: StaffCreateErrorStage): StaffCreateErrorCode {
  const details = errorShape(error);
  const code = typeof details.code === 'string' ? details.code.toLowerCase() : '';
  const status = typeof details.status === 'number' ? details.status : null;
  const message = typeof details.message === 'string' ? details.message.toLowerCase() : '';

  if (stage === 'configuration') return 'service_configuration';
  if (stage === 'auth_admin' && (status === 401 || code === 'invalid_api_key' || message.includes('invalid api key'))) {
    return 'service_configuration';
  }
  if (code === 'email_exists' || code === 'user_already_exists' || status === 409 || message.includes('already registered')) {
    return 'email_exists';
  }
  if (code === 'weak_password' || (message.includes('password') && /weak|too short|at least|too simple/.test(message))) {
    return 'weak_password';
  }
  if (code === '42501' || status === 403 || /permission denied|insufficient privilege|row-level security|not authorized/.test(message)) {
    return 'permission_denied';
  }
  return 'create_failed';
}

export function logStaffCreateSupabaseError(error: unknown): void {
  const details = errorShape(error);
  const code = typeof details.code === 'string' ? details.code : null;
  const status = typeof details.status === 'number' ? details.status : null;
  const message = typeof details.message === 'string' ? details.message : 'Unknown Supabase error';
  // Never log action input: it contains the temporary password and user data.
  console.error('[staff-create] Supabase failure', { code, status, message });
}
