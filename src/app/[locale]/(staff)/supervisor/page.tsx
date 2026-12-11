import { getFormatter, getTranslations } from 'next-intl/server';
import { formatKpiNumber, KpiValue } from '@/features/kpi/components/session-report';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Link } from '@/i18n/navigation';
import { getRecentRedirections } from '@/features/redirections/queries';
import { classifyAlert } from '@/features/redirections/classification';
import { getRecentQualitativeNotes } from '@/features/notes/queries';
import { getRecentEvidence } from '@/features/evidence/queries';
import { getComparisonData } from '@/features/kpi/queries';
import { ComparisonViewSection } from '@/features/kpi/components/comparison';
import { filtersToSearchParams, parseDashboardFilters } from '@/features/reports/filters';
import { getImpactTargets } from '@/features/reports/queries';
import type { ImpactChart } from '@/features/reports/components/impact-charts';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { Suspense } from 'react';
import dynamic from 'next/dynamic';

const ImpactCharts = dynamic(
  () => import('@/features/reports/components/impact-charts').then((m) => m.ImpactCharts),
  { loading: () => <PageSkeleton /> },
);

async function RecentLists() {
  const t = await getTranslations('supervisor');
  const rt = await getTranslations('redirections');
  const nt = await getTranslations('notes');
  const et = await getTranslations('evidence');
  const [alerts, notes, evidence] = await Promise.all([
    getRecentRedirections(), getRecentQualitativeNotes(), getRecentEvidence(),
  ]);
  return <>
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('recentAlerts')}</h2>
      {alerts.map((alert) => (
        <article key={alert.id} className="rounded-xl border border-line p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span dir="ltr">{alert.at_time.slice(0, 8)}</span>
            <span>{alert.is_group ? rt('group') : `${rt('student')}: ${alert.student_code ?? '—'}`}</span>
            <Badge>{rt(classifyAlert(alert) === 'counted' ? 'counted' : classifyAlert(alert) === 'group' ? 'groupAlerts' : classifyAlert(alert) === 'excluded' ? 'excludedAlerts' : 'outsideAlerts')}</Badge>
          </p>
          <p className="mt-1 whitespace-pre-wrap">{alert.reason}</p>
        </article>
      ))}
      {!alerts.length && <p>{t('noRecords')}</p>}
    </Card>
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('recentNotes')}</h2>
      {notes.map((note) => (
        <article key={note.id} className="rounded-xl border border-line p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Badge>{nt(`axis.${note.axis}`)}</Badge>
            {note.student_code && <span>{note.student_code}</span>}
            <span className="text-sm font-normal text-muted">{note.created_at.slice(0, 10)}</span>
          </p>
          <p className="mt-1 whitespace-pre-wrap">{note.observed}</p>
          <p className="whitespace-pre-wrap">{note.interpretation}</p>
        </article>
      ))}
      {!notes.length && <p>{t('noRecords')}</p>}
    </Card>
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('recentEvidence')}</h2>
      {evidence.map((item) => (
        <article key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
          <Badge>{et(`kind.${item.kind}`)}</Badge>
          {item.student_code && <span className="font-semibold">{item.student_code}</span>}
          {item.no_improvement && <Badge>{et('noImprovementBadge')}</Badge>}
          {item.signed_url && <a className="underline" href={item.signed_url} target="_blank" rel="noreferrer">{et('openFile')}</a>}
          <span className="text-sm text-muted">{item.created_at.slice(0, 10)}</span>
          {item.suggested_changes && <p className="w-full whitespace-pre-wrap"><strong>{et('suggestedChanges')}:</strong> {item.suggested_changes}</p>}
        </article>
      ))}
      {!evidence.length && <p>{t('noRecords')}</p>}
    </Card>
  </>;
}

export default async function SupervisorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireRole('supervisor');
  const t = await getTranslations('supervisor');
  const kt = await getTranslations('kpi');
  const rep = await getTranslations('reports');
  const fmt = await getFormatter();
  const filters = parseDashboardFilters(await searchParams);
  const supabase = await createClient();
  const { data: assignments } = await supabase.from('class_assignments').select('class_id').eq('profile_id', user.id).eq('role', 'supervisor');
  const classIds = [...new Set((assignments ?? []).map((a) => a.class_id))];
  const { data: classes } = classIds.length
    ? await supabase.from('classes').select('id,name').in('id', classIds).order('name')
    : { data: [] };
  const selectedClassId = filters.classId && classIds.includes(filters.classId) ? filters.classId : classes?.[0]?.id ?? null;
  const effectiveFilters = { ...filters, classId: selectedClassId };
  const exportParams = filtersToSearchParams(effectiveFilters).toString();

  let sessionsQuery = supabase.from('sessions')
    .select('id,lesson_title,session_date,measurement_type').eq('class_id', selectedClassId ?? '').order('session_date', { ascending: false }).limit(30);
  if (filters.from) sessionsQuery = sessionsQuery.gte('session_date', filters.from);
  if (filters.to) sessionsQuery = sessionsQuery.lte('session_date', filters.to);
  if (filters.measurement !== 'all') sessionsQuery = sessionsQuery.eq('measurement_type', filters.measurement);

  const [{ data: sessions }, comparison, targets] = await Promise.all([
    selectedClassId ? sessionsQuery : Promise.resolve({ data: [] }),
    selectedClassId ? getComparisonData(selectedClassId, { from: filters.from, to: filters.to }) : Promise.resolve(null),
    getImpactTargets(),
  ]);

  const targetFor = (kpi: string) => targets.find((row) => row.kpi === kpi);
  const all = comparison?.all;
  const charts: ImpactChart[] = all ? [
    { key: 'kpi1_completion', title: kt('kpi1'), pre: all.pre.completion.value, post: all.post.completion.value, target: targetFor('kpi1_completion')?.value ?? null, targetIsReference: targetFor('kpi1_completion')?.isReference ?? true, max: 100 },
    { key: 'kpi2_test_average', title: kt('kpi2'), pre: all.pre.testAverage.value, post: all.post.testAverage.value, target: targetFor('kpi2_test_average')?.value ?? null, targetIsReference: targetFor('kpi2_test_average')?.isReference ?? true, max: 10 },
    { key: 'kpi3_on_task', title: kt('kpi3'), pre: all.pre.onTask.value, post: all.post.onTask.value, target: targetFor('kpi3_on_task')?.value ?? null, targetIsReference: targetFor('kpi3_on_task')?.isReference ?? true, max: 100 },
    { key: 'kpi4_redirections', title: kt('kpi4'), pre: all.pre.alerts.value, post: all.post.alerts.value, target: null, targetIsReference: false },
  ] : [];
  const reductionText = all?.alertReduction.status === 'ok' && all.alertReduction.value != null
    ? `${kt('reduction')}: ${all.alertReduction.value}%`
    : `${kt('reduction')}: ${kt('notAvailableShort')}`;

  return <div className="space-y-5">
    <PageHeader title={t('title')} description={t('description')} />

    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{rep('dashboardTitle')}</h2>
      {!classes?.length ? <p>{kt('noAssignedClasses')}</p> : <>
        <details className="filter-drawer lg:open">
        <summary className="flex min-h-12 cursor-pointer items-center rounded-xl border border-line bg-surface px-4 font-semibold lg:hidden">{rep('applyFilters')}</summary>
        <div>
        <form method="get" className="flex flex-wrap items-end gap-2 pt-3 lg:pt-0">
          <label className="space-y-1"><span>{kt('chooseClass')}</span>
            <Select name="classId" defaultValue={selectedClassId ?? ''} aria-label={kt('chooseClass')}>
              {(classes ?? []).map((cls) => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
            </Select>
          </label>
          <label className="space-y-1"><span>{rep('fromDate')}</span><Input name="from" type="date" defaultValue={filters.from ?? ''} /></label>
          <label className="space-y-1"><span>{rep('toDate')}</span><Input name="to" type="date" defaultValue={filters.to ?? ''} /></label>
          <label className="space-y-1"><span>{rep('measurementLabel')}</span>
            <Select name="measurement" defaultValue={filters.measurement} aria-label={rep('measurementLabel')}>
              <option value="all">{rep('allMeasurements')}</option>
              <option value="pre">{kt('pre')}</option>
              <option value="during">{kt('during')}</option>
              <option value="post">{kt('post')}</option>
            </Select>
          </label>
          <Button type="submit" variant="secondary">{rep('applyFilters')}</Button>
        </form>
        </div>
        </details>

        <div className="flex flex-wrap gap-2">
          <a className="min-h-12 content-center rounded-xl border bg-surface px-4" href={`/api/exports?format=csv&${exportParams}`}>{rep('downloadCsv')}</a>
          <a className="min-h-12 content-center rounded-xl border bg-surface px-4" href={`/api/exports?format=xlsx&${exportParams}`}>{rep('downloadExcel')}</a>
          <Link className="min-h-12 content-center rounded-xl border bg-surface px-4" href={`/supervisor/summary?${exportParams}`}>{rep('printSummary')}</Link>
        </div>

        {all && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {([
              { label: kt('kpi1'), kpi: all.post.completion, unit: 'percent' as const, den: kt('denPresent') },
              { label: kt('kpi2'), kpi: all.post.testAverage, unit: 'score' as const, den: kt('denTestTakers') },
              { label: kt('kpi3'), kpi: all.post.onTask, unit: 'percent' as const, den: kt('denValidObs') },
              { label: kt('kpi4'), kpi: all.post.alerts, unit: 'count' as const, den: kt('denPresent') },
            ]).map((card) => (
              <section key={card.label} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                <h3 className="text-sm font-semibold text-muted">{card.label}</h3>
                <p className="mt-1 text-3xl font-bold text-ink"><KpiValue fmt={fmt} notAvailableLabel={kt('notAvailableShort')} kpi={card.kpi} unit={card.unit} /></p>
                <p className="mt-1 text-sm text-muted"><span dir="ltr">({formatKpiNumber(fmt, card.kpi.numerator)} / {formatKpiNumber(fmt, card.kpi.denominator)})</span> · {card.den}</p>
                <p className="text-sm text-muted">{kt('post')}: <span dir="ltr">{formatKpiNumber(fmt, card.kpi.numerator)}</span></p>
              </section>
            ))}
          </div>
        )}

        <ImpactCharts
          charts={charts}
          labels={{ pre: kt('pre'), post: kt('post'), target: rep('targetLabel'), reference: kt('referenceShort'), notAvailable: rep('chartNoData') }}
          reductionText={reductionText}
        />
        <p className="text-sm text-muted">{kt('referenceNote')}</p>
      </>}
    </Card>

    {comparison && <ComparisonViewSection data={comparison} />}

    <Card id="sessions" className="space-y-3">
      <h2 className="text-xl font-bold">{kt('sessionsTitle')}</h2>
      {(sessions ?? []).map((session) => (
        <p key={session.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>{session.session_date} · {session.lesson_title} · {kt(session.measurement_type === 'pre' ? 'pre' : session.measurement_type === 'post' ? 'post' : 'during')}</span>
          <Link className="min-h-12 content-center underline" href={`/supervisor/reports/${session.id}`}>{kt('reportLink')}</Link>
        </p>
      ))}
      {selectedClassId && !sessions?.length && <p>{t('noRecords')}</p>}
    </Card>

    <Suspense fallback={<PageSkeleton />}>
      <RecentLists />
    </Suspense>
  </div>;
}
