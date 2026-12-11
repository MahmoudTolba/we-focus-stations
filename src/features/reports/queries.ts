import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { loadSessionRaw } from '@/features/kpi/queries';
import { classifyAlert } from '@/features/redirections/classification';
import { buildExportRows, type ExportRow, type SessionExportInput } from './export';
import type { DashboardFilters } from './filters';
import type { Database } from '@/types/database';

export type KpiCode = Database['public']['Enums']['kpi_code'];
export const REFERENCE_TARGETS: Record<Exclude<KpiCode, 'kpi4_redirections'>, number> = {
  kpi1_completion: 80,
  kpi2_test_average: 8,
  kpi3_on_task: 85,
};

export async function getImpactTargets(): Promise<{ kpi: KpiCode; value: number; isReference: boolean }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('targets').select('kpi,value,is_reference,approved_by').order('created_at', { ascending: false });
  const latest = new Map<KpiCode, { value: number; isReference: boolean }>();
  for (const row of data ?? []) {
    if (!latest.has(row.kpi)) latest.set(row.kpi, { value: row.value, isReference: row.is_reference || row.approved_by == null });
  }
  return (Object.keys(REFERENCE_TARGETS) as (keyof typeof REFERENCE_TARGETS)[]).map((kpi) => ({
    kpi,
    value: latest.get(kpi)?.value ?? REFERENCE_TARGETS[kpi],
    isReference: latest.get(kpi)?.isReference ?? true,
  }));
}

export type ExportScope = { classIds: string[]; teacherId: string | null };

export async function getExportSessions(filters: DashboardFilters, scope: ExportScope): Promise<SessionExportInput[]> {
  if (!scope.classIds.length) return [];
  const supabase = await createClient();
  let query = supabase.from('sessions')
    .select('id').in('class_id', scope.classIds).order('session_date');
  if (filters.classId) query = query.eq('class_id', filters.classId);
  if (filters.sessionId) query = query.eq('id', filters.sessionId);
  if (filters.from) query = query.gte('session_date', filters.from);
  if (filters.to) query = query.lte('session_date', filters.to);
  if (filters.measurement !== 'all') query = query.eq('measurement_type', filters.measurement);
  if (scope.teacherId) query = query.eq('teacher_id', scope.teacherId);
  const { data: sessions } = await query;
  const inputs: SessionExportInput[] = [];
  for (const session of sessions ?? []) {
    const raw = await loadSessionRaw(session.id);
    if (!raw) continue;
    const countedByStudent = new Map<string, number>();
    for (const alert of raw.alerts) {
      if (alert.student_id && classifyAlert(alert) === 'counted') {
        countedByStudent.set(alert.student_id, (countedByStudent.get(alert.student_id) ?? 0) + 1);
      }
    }
    inputs.push({
      sessionDate: raw.session.session_date,
      sessionTitle: raw.session.lesson_title,
      measurementType: raw.session.measurement_type,
      students: raw.rosterIds.map((id) => {
        const observations = raw.observationsByStudent.get(id) ?? [];
        return {
          code: raw.codes.get(id) ?? id,
          present: raw.attendance.get(id) === 'present',
          attendanceRecorded: raw.attendance.has(id),
          completed: raw.completedIds.has(id),
          score: raw.scores.get(id) ?? null,
          validObservations: observations.filter((v) => v === 'on_task' || v === 'off_task').length,
          onTaskObservations: observations.filter((v) => v === 'on_task').length,
          countedAlerts: countedByStudent.get(id) ?? 0,
        };
      }),
    });
  }
  return inputs;
}

export async function getExportRows(filters: DashboardFilters, scope: ExportScope): Promise<ExportRow[]> {
  return buildExportRows(await getExportSessions(filters, scope));
}
