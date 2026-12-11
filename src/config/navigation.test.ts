import { describe, expect, it } from 'vitest';
import { activeNavHref, parseSidebarCollapsed, roleNavItems } from './navigation';

describe('role-based navigation items', () => {
  it('gives each role its own items', () => {
    expect(roleNavItems('admin').map((i) => i.href)).toEqual(['/admin', '/admin/classes', '/admin/students']);
    expect(roleNavItems('teacher').map((i) => i.href)).toContain('/teacher/sessions');
    expect(roleNavItems('observer').map((i) => i.href)).toEqual(['/observer']);
    expect(roleNavItems('supervisor').map((i) => i.labelKey)).toEqual(['dashboard', 'reports', 'summaryExports']);
    expect(roleNavItems('student')).toEqual([]);
  });

  it('marks the longest prefix as active and strips the locale', () => {
    expect(activeNavHref('/ar/supervisor/reports/abc', 'supervisor')).toBe('/supervisor#sessions');
    expect(activeNavHref('/en/supervisor', 'supervisor')).toBe('/supervisor');
    expect(activeNavHref('/ar/teacher/sessions/abc/run', 'teacher')).toBe('/teacher/sessions');
    expect(activeNavHref('/ar/teacher', 'teacher')).toBe('/teacher');
    expect(activeNavHref('/ar/unknown', 'teacher')).toBeNull();
  });

  it('gives every item an icon key and a section', () => {
    for (const role of ['admin', 'teacher', 'observer', 'supervisor'] as const) {
      for (const item of roleNavItems(role)) {
        expect(item.icon).toMatch(/^(dashboard|classes|students|sessions|reports|exports|users)$/);
        expect(['main', 'manage', 'insights']).toContain(item.section);
      }
    }
    expect(roleNavItems('admin')[0]).toMatchObject({ labelKey: 'users', icon: 'users', section: 'main' });
    expect(roleNavItems('supervisor').map((i) => i.icon)).toEqual(['dashboard', 'reports', 'exports']);
    expect(roleNavItems('supervisor').map((i) => i.section)).toEqual(['main', 'insights', 'insights']);
  });

  it('reads the sidebar collapse cookie conservatively', () => {
    expect(parseSidebarCollapsed('collapsed')).toBe(true);
    expect(parseSidebarCollapsed('expanded')).toBe(false);
    expect(parseSidebarCollapsed(undefined)).toBe(false);
    expect(parseSidebarCollapsed(null)).toBe(false);
  });
});
