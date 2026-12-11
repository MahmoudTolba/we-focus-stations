import 'server-only';

import { cache } from 'react';
import { getLocale } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { AppRole } from './authorization';
import { hasAllowedRole, roleHomePath } from './authorization';

export type CurrentUser = {
  id: string;
  email: string | null;
  role: AppRole;
  fullName: string | null;
  locale: 'ar' | 'en';
  studentId: string | null;
};

// Per-request memoisation: layout and page share one auth+profile lookup.
// getUser() (full JWT validation) stays — a security decision needs it.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, full_name, locale, student_id')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError || !profile) return null;

  return {
    id: user.id,
    email: user.email ?? null,
    role: profile.role,
    fullName: profile.full_name,
    locale: profile.locale === 'en' ? 'en' : 'ar',
    studentId: profile.student_id,
  };
});

export async function requireRole(...roles: AppRole[]): Promise<CurrentUser> {
  const locale = await getLocale();
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login`);
  if (!hasAllowedRole(user.role, roles)) redirect(`/${locale}${roleHomePath(user.role)}`);
  return user;
}

export async function requireSessionTeacher(sessionId: string) {
  const locale = await getLocale();
  const user = await requireRole('teacher');
  const supabase = await createClient();
  const { data: session } = await supabase
    .from('sessions')
    .select('id, lesson_title, session_date, status')
    .eq('id', sessionId)
    .eq('teacher_id', user.id)
    .maybeSingle();
  if (!session) redirect(`/${locale}/teacher`);
  return { user, session };
}
