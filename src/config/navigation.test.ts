import { describe, expect, it } from 'vitest';
import { activeNavHref, parseSidebarCollapsed, roleNavItems } from './navigation';

const ALL_ICONS = ['dashboard', 'classes', 'students', 'sessions', 'reports', 'exports', 'users'] as const;

describe('roleNavItems (Task I2)', () => {
  it('gives every item a known icon key, an href, and a section', () => {
    for (const role of ['admin', 'teacher', 'observer', 'supervisor'] as const) {
      const items = roleNavItems(role);
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(ALL_ICONS).toContain(item.icon);
        expect(item.href.startsWith('/')).toBe(true);
        expect(['main', 'manage', 'insights']).toContain(item.section);
        expect(item.labelKey.length).toBeGreaterThan(0);
      }
    }
  });

  it('groups teacher items into main then manage sections, in order', () => {
    const items = roleNavItems('teacher');
    expect(items.map((item) => item.section)).toEqual(['main', 'manage', 'manage', 'manage']);
    expect(items.map((item) => item.href)).toEqual([
      '/teacher',
      '/teacher/classes',
      '/teacher/classes',
      '/teacher/sessions',
    ]);
  });

  it('groups admin items into main then manage', () => {
    const items = roleNavItems('admin');
    expect(items.map((item) => item.section)).toEqual(['main', 'manage', 'manage']);
    expect(items[0]).toMatchObject({ href: '/admin', icon: 'users' });
  });

  it('groups supervisor items into main then insights', () => {
    const items = roleNavItems('supervisor');
    expect(items.map((item) => item.section)).toEqual(['main', 'insights', 'insights']);
    expect(items.map((item) => item.icon)).toEqual(['dashboard', 'reports', 'exports']);
  });

  it('gives the observer a single sessions entry', () => {
    expect(roleNavItems('observer')).toEqual([
      expect.objectContaining({ labelKey: 'sessions', href: '/observer', icon: 'sessions', section: 'main' }),
    ]);
  });

  it('gives students no staff navigation', () => {
    expect(roleNavItems('student')).toEqual([]);
  });
});

describe('parseSidebarCollapsed', () => {
  it('is collapsed only for the exact cookie value', () => {
    expect(parseSidebarCollapsed('collapsed')).toBe(true);
    expect(parseSidebarCollapsed('expanded')).toBe(false);
    expect(parseSidebarCollapsed(null)).toBe(false);
    expect(parseSidebarCollapsed(undefined)).toBe(false);
    expect(parseSidebarCollapsed('')).toBe(false);
  });
});

describe('activeNavHref', () => {
  it('matches exact items only on their full path', () => {
    expect(activeNavHref('/ar/teacher', 'teacher')).toBe('/teacher');
    expect(activeNavHref('/en/teacher/sessions', 'teacher')).toBe('/teacher/sessions');
    expect(activeNavHref('/ar/teacher/sessions/abc', 'teacher')).toBe('/teacher/sessions');
  });

  it('returns null when nothing matches', () => {
    expect(activeNavHref('/ar/profile', 'teacher')).toBeNull();
  });
});
