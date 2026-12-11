import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { getSessionRedirections } from '@/features/redirections/queries';
import { summarizeAlerts, type AlertBucket } from '@/features/redirections/classification';
import { alertCountKpi, completionKpi, difference, onTaskKpi, redirectionReduction, testAverageKpi, type KpiResult, type ObservationValue } from './kpi';
import { pairedStudentIds } from './comparison';
import type { RedirectionItem } from '@/features/redirections/types';

export type SessionKpis = { completion: KpiResult; testAverage: KpiResult; onTask: KpiResult; alerts: KpiResult };

export type AuditHistoryItem = {
  id: number; table_name: string; reason: string; old: unknown; new: unknown; created_at: string;
};

export type SessionReportData = {
  session: { id: string; lesson_title: string; session_date: string; measurement_type: 'pre' | 'during' | 'post'; class_id: string; approved_at: string | null; approved_by: string | null };
  assessmentId: string | null;
  approvals: { decision: string; note: string | null; created_at: string }[];
  auditHistory: AuditHistoryItem[];
  counts: { present: number; absent: number; notRecorded: number; completed: number; roster: number };
  missing: { attendance: boolean; scores: boolean; observations: boolean };
  scoreRows: { studentId: string; code: string; score: number }[];
  rosterCodes: { studentId: string; code: string }[];
  observationCounts: { onTask: number; offTask: number; unavailable: number };
  alertSummary: Record<AlertBucket, number> & { total: number };
  alerts: RedirectionItem[];
  kpis: SessionKpis;
};

export type RawSession = {
  session: SessionReportData['session'];
  assessmentId: string | null;
  codes: Map<string, string>;
  rosterIds: string[];
  attendance: Map<string, 'present' | 'absent'>;
  completedIds: Set<string>;
  scores: Map<string, number>;
  observationsByStudent: Map<string, ObservationValue[]>;
  alerts: RedirectionItem[];
  presentCount: number;
};

export async function loadSessionRaw(sessionId: string): Promise<RawSession | null> {
  const supabase = await createClient();
  const { data: session } = await supabase.from('sessions')
    .select('id,lesson_title,session_date,measurement_type,class_id,approved_at,approved_by').eq('id', sessionId).maybeSingle();
  if (!session) return null;
  const preferredKind = session.measurement_type === 'pre' ? 'pre' : 'post';
  const [{ data: roster }, { data: attendanceRows }, { data: completionRows }, { data: assessments }, { data: observationRows }, alerts] = await Promise.all([
    supabase.from('students').select('id,code').eq('class_id', session.class_id).order('code'),
    supabase.from('attendance').select('student_id,status').eq('session_id', sessionId),
    supabase.from('individual_task_completion').select('student_id,completed').eq('session_id', sessionId),
    supabase.from('assessments').select('id,kind').eq('session_id', sessionId).in('kind', ['pre', 'post']).order('created_at', { ascending: false }),
    supabase.from('observations').select('student_id,value').eq('session_id', sessionId),
    getSessionRedirections(sessionId),
  ]);
  const codes = new Map((roster ?? []).map((s) => [s.id, s.code]));
  const attendance = new Map((attendanceRows ?? []).map((r) => [r.student_id, r.status]));
  const completedIds = new Set((completionRows ?? []).filter((r) => r.completed).map((r) => r.student_id));
  const chosen = (assessments ?? []).find((a) => a.kind === preferredKind) ?? (assessments ?? []).find((a) => a.kind === 'pre') ?? (assessments ?? []).find((a) => a.kind === 'post');
  const { data: scoreRows } = chosen
    ? await supabase.from('scores').select('student_id,score').eq('assessment_id', chosen.id)
    : { data: [] };
  const scores = new Map((scoreRows ?? []).map((r) => [r.student_id, r.score]));
  const observationsByStudent = new Map<string, ObservationValue[]>();
  for (const row of observationRows ?? []) {
    const list = observationsByStudent.get(row.student_id) ?? [];
    list.push(row.value);
    observationsByStudent.set(row.student_id, list);
  }
  return {
    session, assessmentId: chosen?.id ?? null, codes,
    rosterIds: (roster ?? []).map((s) => s.id),
    attendance, completedIds, scores, observationsByStudent, alerts,
    presentCount: [...attendance.values()].filter((v) => v === 'present').length,
  };
}

function kpisForRaw(raw: RawSession, cohort?: ReadonlySet<string>): SessionKpis {
  const ids = cohort ? raw.rosterIds.filter((id) => cohort.has(id)) : raw.rosterIds;
  const completion = completionKpi(ids.map((id) => ({
    present: raw.attendance.get(id) === 'present',
    completed: raw.completedIds.has(id),
  })));
  const testAverage = testAverageKpi(ids.map((id) => raw.scores.get(id) ?? null));
  const observations = ids.flatMap((id) => raw.observationsByStudent.get(id) ?? []);
  const scopedAlerts = cohort
    ? raw.alerts.filter((a) => a.student_id != null && cohort.has(a.student_id))
    : raw.alerts;
  return {
    completion,
    testAverage,
    onTask: onTaskKpi(observations),
    alerts: alertCountKpi(scopedAlerts, cohort ? ids.length : raw.presentCount),
  };
}

export async function getSessionReportData(sessionId: string): Promise<SessionReportData | null> {
  const raw = await loadSessionRaw(sessionId);
  if (!raw) return null;
  const supabase = await createClient();
  const [{ data: approvalRows }, { data: auditRows }] = await Promise.all([
    supabase.from('approvals').select('decision,note,created_at').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(5),
    supabase.from('audit_log').select('id,table_name,reason,old,new,created_at').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(50),
  ]);
  let onTask = 0; let offTask = 0; let unavailable = 0;
  for (const values of raw.observationsByStudent.values()) {
    for (const value of values) {
      if (value === 'on_task') onTask += 1;
      else if (value === 'off_task') offTask += 1;
      else unavailable += 1;
    }
  }
  return {
    session: raw.session,
    assessmentId: raw.assessmentId,
    approvals: approvalRows ?? [],
    auditHistory: (auditRows ?? []) as AuditHistoryItem[],
    counts: {
      present: raw.presentCount,
      absent: [...raw.attendance.values()].filter((v) => v === 'absent').length,
      notRecorded: raw.rosterIds.length - raw.attendance.size,
      completed: raw.completedIds.size,
      roster: raw.rosterIds.length,
    },
    missing: {
      attendance: raw.attendance.size === 0,
      scores: raw.scores.size === 0,
      observations: onTask + offTask + unavailable === 0,
    },
    rosterCodes: raw.rosterIds.map((id) => ({ studentId: id, code: raw.codes.get(id) ?? id })),
    scoreRows: [...raw.scores.entries()]
      .map(([studentId, score]) => ({ studentId, code: raw.codes.get(studentId) ?? studentId, score }))
      .sort((a, b) => a.code.localeCompare(b.code)),
    observationCounts: { onTask, offTask, unavailable },
    alertSummary: summarizeAlerts(raw.alerts),
    alerts: raw.alerts,
    kpis: kpisForRaw(raw),
  };
}

export type ComparisonView = {
  pre: SessionKpis;
  post: SessionKpis;
  differences: { completion: number | null; testAverage: number | null; onTask: number | null; alerts: number | null };
  alertReduction: KpiResult;
};
export type ComparisonData = {
  preSession: { id: string; session_date: string } | null;
  postSession: { id: string; session_date: string } | null;
  all: ComparisonView | null;
  paired: (ComparisonView & { cohortSizes: { completion: number; test: number; onTask: number; alerts: number } }) | null;
};

function buildView(pre: SessionKpis, post: SessionKpis): ComparisonView {
  return {
    pre, post,
    differences: {
      completion: difference(pre.completion.value, post.completion.value),
      testAverage: difference(pre.testAverage.value, post.testAverage.value),
      onTask: difference(pre.onTask.value, post.onTask.value),
      alerts: difference(pre.alerts.value, post.alerts.value),
    },
    alertReduction: redirectionReduction(pre.alerts.value, post.alerts.value),
  };
}

export async function getComparisonData(classId: string, period?: { from: string | null; to: string | null }): Promise<ComparisonData> {
  const supabase = await createClient();
  let query = supabase.from('sessions')
    .select('id,session_date,measurement_type').eq('class_id', classId);
  if (period?.from) query = query.gte('session_date', period.from);
  if (period?.to) query = query.lte('session_date', period.to);
  const { data: sessions } = await query.order('session_date', { ascending: false });
  const preMeta = (sessions ?? []).find((s) => s.measurement_type === 'pre');
  const postMeta = (sessions ?? []).find((s) => s.measurement_type === 'post');
  if (!preMeta || !postMeta) {
    return { preSession: preMeta ?? null, postSession: postMeta ?? null, all: null, paired: null };
  }
  const [preRaw, postRaw] = await Promise.all([loadSessionRaw(preMeta.id), loadSessionRaw(postMeta.id)]);
  if (!preRaw || !postRaw) return { preSession: preMeta, postSession: postMeta, all: null, paired: null };

  const all = buildView(kpisForRaw(preRaw), kpisForRaw(postRaw));

  const presentBoth = new Set(pairedStudentIds(
    new Map([...preRaw.attendance.entries()].filter(([, v]) => v === 'present')),
    new Map([...postRaw.attendance.entries()].filter(([, v]) => v === 'present')),
  ));
  const scoredBoth = new Set(pairedStudentIds(preRaw.scores, postRaw.scores));
  const validObsMap = (raw: RawSession) => new Map(
    [...raw.observationsByStudent.entries()]
      .filter(([, values]) => values.some((v) => v === 'on_task' || v === 'off_task'))
      .map(([id]) => [id, true] as const),
  );
  const observedBoth = new Set(pairedStudentIds(validObsMap(preRaw), validObsMap(postRaw)));

  const pairedPre = kpisForRaw(preRaw, presentBoth);
  const pairedPost = kpisForRaw(postRaw, presentBoth);
  // KPI2/KPI3 paired values use their own measured-in-both cohorts.
  pairedPre.testAverage = testAverageKpi([...scoredBoth].map((id) => preRaw.scores.get(id) ?? null));
  pairedPost.testAverage = testAverageKpi([...scoredBoth].map((id) => postRaw.scores.get(id) ?? null));
  pairedPre.onTask = onTaskKpi([...observedBoth].flatMap((id) => preRaw.observationsByStudent.get(id) ?? []));
  pairedPost.onTask = onTaskKpi([...observedBoth].flatMap((id) => postRaw.observationsByStudent.get(id) ?? []));
  const paired = {
    ...buildView(pairedPre, pairedPost),
    cohortSizes: { completion: presentBoth.size, test: scoredBoth.size, onTask: observedBoth.size, alerts: presentBoth.size },
  };

  return {
    preSession: { id: preRaw.session.id, session_date: preRaw.session.session_date },
    postSession: { id: postRaw.session.id, session_date: postRaw.session.session_date },
    all,
    paired,
  };
}
