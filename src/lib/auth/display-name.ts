const ROLE_WORDS = new Set([
  'admin', 'teacher', 'observer', 'supervisor', 'student',
  'الإدارة', 'المدير', 'المعلمة', 'معلمة', 'الراصد', 'المشرف', 'الطالب', 'طالب',
]);

export function isRoleWordName(value: string | null | undefined): boolean {
  if (!value) return false;
  return ROLE_WORDS.has(value.trim().toLowerCase());
}

/**
 * Single display-name rule for signed-in users (Task G):
 * trimmed full_name → email local part → localized fallback label.
 * A role word is never treated as a person's name.
 */
export function displayNameFor(
  input: { fullName?: string | null; full_name?: string | null; email?: string | null },
  fallbackLabel: string,
): string {
  const fullName = (input.fullName ?? input.full_name ?? '').trim();
  if (fullName && !isRoleWordName(fullName)) return fullName;
  const localPart = (input.email ?? '').split('@')[0]?.trim() ?? '';
  if (localPart) return localPart;
  return fallbackLabel;
}

/** One-or-two-letter avatar initials from a display name (any script). */
export function displayNameInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const first = Array.from(words[0]!)[0] ?? '?';
  const second = words[1] ? Array.from(words[1])[0] ?? '' : '';
  return `${first}${second}`.toUpperCase();
}
