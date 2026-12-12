import type { ReactNode } from 'react';
import { getLocale } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { LanguageSwitcher } from '@/components/language-switcher';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { AppFooter } from '@/components/ui/app-footer';
import { appName, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireRole('student');
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: student } = user.studentId
    ? await supabase.from('students').select('code,display_name').eq('id', user.studentId).maybeSingle()
    : { data: null };
  return <div className="min-h-screen bg-surface-muted">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-surface px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <Logo locale={locale} size={44} variant="mark" priority decorative />
        <div>
          <p className="font-bold text-ink">{appName(locale)}</p>
          <p className="text-sm text-muted">{schoolName(locale)}</p>
          {student && <p className="text-sm font-semibold text-brand-800 dark:text-brand-300"><span dir="ltr">{student.code}</span> · {student.display_name}</p>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher />
        <LogoutButton />
      </div>
    </header>
    <main id="main-content" className="mx-auto max-w-4xl p-4 sm:p-6">{children}<AppFooter /></main>
  </div>;
}
