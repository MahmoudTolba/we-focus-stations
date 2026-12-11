import type { AppRole } from '@/lib/auth/authorization';

export type NavIconKey = 'dashboard' | 'classes' | 'students' | 'sessions' | 'reports' | 'exports' | 'users';
export type NavSectionKey = 'main' | 'manage' | 'insights';

export type NavItem = {
  /** Key inside the `navigation` message namespace. */
  labelKey: string;
  href: string;
  icon: NavIconKey;
  section: NavSectionKey;
  /** Match this item only on the exact path (avoids ambiguous prefix wins). */
  exact?: boolean;
};

const adminItems: NavItem[] = [
  { labelKey: 'users', href: '/admin', icon: 'users', section: 'main' },
  { labelKey: 'classes', href: '/admin/classes', icon: 'classes', section: 'manage' },
  { labelKey: 'students', href: '/admin/students', icon: 'students', section: 'manage' },
];

const teacherItems: NavItem[] = [
  { labelKey: 'dashboard', href: '/teacher', icon: 'dashboard', section: 'main', exact: true },
  { labelKey: 'classes', href: '/teacher/classes', icon: 'classes', section: 'manage' },
  { labelKey: 'students', href: '/teacher/classes', icon: 'students', section: 'manage' },
  { labelKey: 'sessions', href: '/teacher/sessions', icon: 'sessions', section: 'manage' },
];

const observerItems: NavItem[] = [
  { labelKey: 'sessions', href: '/observer', icon: 'sessions', section: 'main' },
];

const supervisorItems: NavItem[] = [
  { labelKey: 'dashboard', href: '/supervisor', icon: 'dashboard', section: 'main', exact: true },
  { labelKey: 'reports', href: '/supervisor#sessions', icon: 'reports', section: 'insights' },
  { labelKey: 'summaryExports', href: '/supervisor/summary', icon: 'exports', section: 'insights' },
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
