import { describe, expect, it } from 'vitest';
import { mapStaffCreateError } from './error-mapping';

describe('staff account error mapping', () => {
  it('maps email conflicts and password policy errors', () => {
    expect(mapStaffCreateError({ code: 'email_exists', status: 422, message: 'User already registered' }, 'auth_admin')).toBe('email_exists');
    expect(mapStaffCreateError({ code: 'weak_password', status: 422, message: 'Password is too weak' }, 'auth_admin')).toBe('weak_password');
  });

  it('maps service configuration and database authorization failures', () => {
    expect(mapStaffCreateError(new Error('missing server configuration'), 'configuration')).toBe('service_configuration');
    expect(mapStaffCreateError({ code: '42501', status: 403, message: 'permission denied for table profiles' }, 'profile_update')).toBe('permission_denied');
    expect(mapStaffCreateError({ status: 401, message: 'Invalid API key' }, 'auth_admin')).toBe('service_configuration');
  });

  it('uses a generic code for unrecognized Supabase failures', () => {
    expect(mapStaffCreateError({ code: 'unexpected', status: 500, message: 'request failed' }, 'auth_admin')).toBe('create_failed');
  });
});
