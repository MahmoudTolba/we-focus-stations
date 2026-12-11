import { describe, expect, it } from 'vitest';
import { displayNameFor, displayNameInitials, isRoleWordName } from './display-name';

describe('display-name rule (Task G)', () => {
  it('prefers the trimmed full name', () => {
    expect(displayNameFor({ fullName: '  Mahmoud Ali  ', email: 'm@example.test' }, 'User')).toBe('Mahmoud Ali');
    expect(displayNameFor({ full_name: 'سارة أحمد', email: 's@example.test' }, 'مستخدم')).toBe('سارة أحمد');
  });

  it('never shows a role word as a person name', () => {
    expect(isRoleWordName('Student')).toBe(true);
    expect(isRoleWordName(' teacher ')).toBe(true);
    expect(isRoleWordName('الطالب')).toBe(true);
    expect(displayNameFor({ fullName: 'Student', email: 'admin@school.test' }, 'User')).toBe('admin');
  });

  it('falls back to the email local part, then the localized label', () => {
    expect(displayNameFor({ fullName: '  ', email: 'head.teacher@school.test' }, 'User')).toBe('head.teacher');
    expect(displayNameFor({ fullName: null, email: null }, 'User')).toBe('User');
    expect(displayNameFor({}, 'مستخدم')).toBe('مستخدم');
  });

  it('keeps names that merely contain a role word', () => {
    expect(displayNameFor({ fullName: 'Student Union Rep' }, 'User')).toBe('Student Union Rep');
  });

  it('builds initials for Latin and Arabic names', () => {
    expect(displayNameInitials('Mahmoud Ali')).toBe('MA');
    expect(displayNameInitials('سارة أحمد')).toBe('سأ');
    expect(displayNameInitials('Madonna')).toBe('M');
    expect(displayNameInitials('  ')).toBe('?');
  });
});
