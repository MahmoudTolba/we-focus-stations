import type { AppRole } from '@/lib/auth/authorization';

export type NavItem = {
  /** Key inside the `navigation` message namespace. */
  labelKey: string;
  href: string;
  /** Match this item only on the exact path (avoids ambiguous prefix wins). */
  exact?: boolean;
};

const adminItems: NavItem[] = [
  { labelKey: 'dashboard', href: '/admin' },
  { labelKey: 'classes', href: '/admin/classes' },
  { labelKey: 'students', href: '/admin/students' },
];

const teacherItems: NavItem[] = [
  { labelKey: 'dashboard', href: '/teacher', exact: true },
  { labelKey: 'classes', href: '/teacher/classes' },
  { labelKey: 'students', href: '/teacher/classes' },
  { labelKey: 'sessions', href: '/teacher/sessions' },
];

const observerItems: NavItem[] = [
  { labelKey: 'sessions', href: '/observer' },
];

const supervisorItems: NavItem[] = [
  { labelKey: 'dashboard', href: '/supervisor', exact: true },
  { labelKey: 'reports', href: '/supervisor#sessions' },
  { labelKey: 'summaryExports', href: '/supervisor/summary' },
];

export function roleNavItems(role: AppRole): NavItem[] {
  switch (role) {
    case 'admin': return adminItems;
    case 'teacher': return teacherItems;
    case 'observer': return observerItems;
    case 'supervisor': return supervisorItems;
    case 'student': return [];
  }
}

export const SIDEBAR_COOKIE_NAME = 'sidebar';

/** Collapsed only when the persisted cookie value is exactly "collapsed". */
export function parseSidebarCollapsed(value: string | null | undefined): boolean {
  return value === 'collapsed';
}

/** Longest matching item wins; exact items only match their full path. */
export function activeNavHref(pathname: string, role: AppRole): string | null {
  const clean = pathname.replace(/^\/(ar|en)(?=\/|$)/, '') || '/';
  let best: NavItem | null = null;
  let bestLength = -1;
  for (const item of roleNavItems(role)) {
    const base = item.href.split('#')[0];
    const matches = item.exact ? clean === base : clean === base || clean.startsWith(`${base}/`);
    if (matches && base.length > bestLength) {
      best = item;
      bestLength = base.length;
    }
  }
  return best?.href ?? null;
}
