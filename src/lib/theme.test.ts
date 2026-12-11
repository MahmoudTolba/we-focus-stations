import { describe, expect, it } from 'vitest';
import { nextThemeMode, parseThemeCookie, resolveTheme, themeCookieValue } from './theme';

describe('theme resolution', () => {
  it('maps cookie values to modes, defaulting to system', () => {
    expect(parseThemeCookie('light')).toBe('light');
    expect(parseThemeCookie('dark')).toBe('dark');
    expect(parseThemeCookie('system')).toBe('system');
    expect(parseThemeCookie(undefined)).toBe('system');
    expect(parseThemeCookie('')).toBe('system');
    expect(parseThemeCookie('sepia')).toBe('system');
    expect(parseThemeCookie(null)).toBe('system');
  });

  it('resolves system through the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('cycles system → light → dark → system', () => {
    expect(nextThemeMode('system')).toBe('light');
    expect(nextThemeMode('light')).toBe('dark');
    expect(nextThemeMode('dark')).toBe('system');
  });

  it('builds a persistent first-party cookie value', () => {
    expect(themeCookieValue('dark')).toContain('theme=dark');
    expect(themeCookieValue('dark')).toContain('Path=/');
    expect(themeCookieValue('dark')).toContain('SameSite=Lax');
  });
});
