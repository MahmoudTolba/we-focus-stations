import { z } from 'zod';
import ar from '@/messages/ar.json';
import en from '@/messages/en.json';
import type { AppLocale } from '@/i18n/locale';

function messages(locale: AppLocale) {
  return locale === 'ar' ? ar.validation : en.validation;
}

const locales = ['ar', 'en'] as const;
const roles = ['admin', 'teacher', 'observer', 'supervisor'] as const;

export function loginSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    email: z.string().trim().min(1, m.required).email(m.email),
    password: z.string().min(1, m.required),
  });
}

export function joinSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    joinCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,12}$/, m.sessionCode),
    studentCode: z.string().trim().toUpperCase().regex(/^ST[0-9]{2,}$/, m.studentCode),
  });
}

export function resetConnectionSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    sessionId: z.string().uuid(m.session),
    studentCode: z.string().trim().toUpperCase().regex(/^ST[0-9]{2,}$/, m.studentCode),
  });
}

export function switchStudentSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    sessionId: z.string().uuid(m.session),
    studentCode: z.string().trim().toUpperCase().regex(/^ST[0-9]{2,}$/, m.studentCode),
  });
}

export function createStaffSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    email: z.string().trim().min(1, m.required).email(m.email),
    temporaryPassword: z.string().min(12, m.passwordMin),
    fullName: z.string().trim().min(2, m.nameMin).max(120),
    role: z.enum(roles, { error: m.role }),
    accountLocale: z.enum(locales, { error: m.locale }),
  });
}

export function updateStaffSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    userId: z.string().uuid(m.user),
    fullName: z.string().trim().min(2, m.nameMin).max(120),
    role: z.enum(roles, { error: m.role }),
    accountLocale: z.enum(locales, { error: m.locale }),
  });
}

/** Own-profile name update: only fullName is accepted; any role field is stripped. */
export function profileNameSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    fullName: z.string().trim().min(2, m.nameMin).max(80, m.nameMax),
  });
}

export function assignmentSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    userId: z.string().uuid(m.user),
    classId: z.string().uuid(m.class),
  });
}

export function changePasswordSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    password: z.string().min(12, m.passwordMin),
    confirmPassword: z.string().min(1, m.required),
  }).refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: m.passwordConfirm,
  });
}

export function joinCodeSchema(locale: AppLocale) {
  const m = messages(locale);
  return z.object({
    locale: z.enum(locales),
    sessionId: z.string().uuid(m.session),
    expiresInMinutes: z.coerce.number().int().refine((value) => [15, 30, 60, 120, 240].includes(value), m.expiry),
  });
}

export type LoginInput = z.infer<ReturnType<typeof loginSchema>>;
