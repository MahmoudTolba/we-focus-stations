import type { Database } from '@/types/database';

export type ExcludedType = Database['public']['Enums']['redirection_excluded_type'] | null;
export type AlertBucket = 'counted' | 'group' | 'excluded' | 'outside';

export type ClassifiableAlert = {
  at_time: string;
  is_group: boolean;
  excluded_type: ExcludedType;
};

// Fixed observation window (FR-20 / KPI 4): at_time >= 12:40 and < 13:00,
// matching the generated in_window column. Accepts "HH:MM" or "HH:MM:SS".
export function isInAlertWindow(atTime: string): boolean {
  const normalized = atTime.length === 5 ? `${atTime}:00` : atTime;
  return normalized >= '12:40:00' && normalized < '13:00:00';
}

// Priority: excluded types are always shown separately (never counted),
// then group alerts, then outside-window individual alerts.
export function classifyAlert(alert: ClassifiableAlert): AlertBucket {
  if (alert.excluded_type != null) return 'excluded';
  if (alert.is_group) return 'group';
  if (!isInAlertWindow(alert.at_time)) return 'outside';
  return 'counted';
}

export function summarizeAlerts(alerts: ClassifiableAlert[]): Record<AlertBucket, number> & { total: number } {
  const summary: Record<AlertBucket, number> & { total: number } = { counted: 0, group: 0, excluded: 0, outside: 0, total: alerts.length };
  for (const alert of alerts) summary[classifyAlert(alert)] += 1;
  return summary;
}
