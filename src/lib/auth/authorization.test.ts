import { describe, expect, it } from 'vitest';
import { hasAllowedRole, roleHomePath } from './authorization';

describe('role authorization helpers', () => {
  it('allows only an explicitly permitted application role', () => {
    expect(hasAllowedRole('admin', ['admin'])).toBe(true);
    expect(hasAllowedRole('student', ['teacher', 'observer'])).toBe(false);
  });

  it('maps roles to their locale-relative workspace route', () => {
    expect(roleHomePath('admin')).toBe('/admin');
    expect(roleHomePath('student')).toBe('/student');
  });
});
