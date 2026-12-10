import type { Database } from '@/types/database';

export type AppRole = Database['public']['Enums']['app_role'];
export const staffRoles = ['admin', 'teacher', 'observer', 'supervisor'] as const satisfies readonly AppRole[];

export function hasAllowedRole(role: AppRole, allowed: readonly AppRole[]): boolean {
  return allowed.includes(role);
}

export function roleHomePath(role: AppRole): string {
  return role === 'student' ? '/student' : `/${role}`;
}
