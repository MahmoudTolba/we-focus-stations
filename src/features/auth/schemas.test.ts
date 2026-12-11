import { describe, expect, it } from 'vitest';
import { createStaffSchema, joinSchema, profileNameSchema } from './schemas';

describe('student join validation', () => {
  it('normalizes join and student codes before use', () => {
    expect(joinSchema('en').parse({ locale: 'en', joinCode: 'a1b2c3', studentCode: 'st01' })).toMatchObject({
      joinCode: 'A1B2C3', studentCode: 'ST01',
    });
  });

  it('rejects malformed join codes and student codes', () => {
    expect(joinSchema('ar').safeParse({ locale: 'ar', joinCode: 'bad code', studentCode: '1' }).success).toBe(false);
  });

  it('trims full names and accepts plus-addressed staff email', () => {
    const input = createStaffSchema('en').parse({
      locale: 'en',
      email: 'mahmoud+teacher@example.com',
      temporaryPassword: 'correct-horse-battery',
      fullName: '  Test Teacher  ',
      role: 'teacher',
      accountLocale: 'en',
    });
    expect(input.email).toBe('mahmoud+teacher@example.com');
    expect(input.fullName).toBe('Test Teacher');
  });
});

describe('own-profile name update (Task G)', () => {
  it('trims the name and enforces 2–80 characters', () => {
    expect(profileNameSchema('en').parse({ locale: 'en', fullName: '  Sara Ali  ' }).fullName).toBe('Sara Ali');
    expect(profileNameSchema('ar').safeParse({ locale: 'ar', fullName: 'أ' }).success).toBe(false);
    expect(profileNameSchema('en').safeParse({ locale: 'en', fullName: 'x'.repeat(81) }).success).toBe(false);
  });

  it('strips any role field so a user cannot change their own role', () => {
    const parsed = profileNameSchema('en').parse({ locale: 'en', fullName: 'Escalating User', role: 'admin' });
    expect(parsed.fullName).toBe('Escalating User');
    expect((parsed as Record<string, unknown>).role).toBeUndefined();
  });
});
