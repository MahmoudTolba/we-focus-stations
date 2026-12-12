import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { appName, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';
import { Badge, Card } from '@/components/ui';
import { classifyAlert } from '@/features/redirections/classification';
import type { KpiResult } from '../kpi';
import type { SessionReportData } from '../queries';

type Format = Awaited<ReturnType<typeof getFormatter>>;

export function formatKpiNumber(fmt: Format, value: number): string {
  return fmt.number(value, { numberingSystem: 'latn', maximumFractionDigits: 2 });
}

export function KpiValue({ fmt, notAvailableLabel, kpi, unit }: { fmt: Format; notAvailableLabel: string; kpi: KpiResult; unit: 'percent' | 'score' | 'count' }) {
  if (kpi.status !== 'ok' || kpi.value == null) return <span>{notAvailableLabel}</span>;
  const text = formatKpiNumber(fmt, kpi.value);
  return <span dir="ltr">{unit === 'percent' ? `${text}%` : unit === 'score' ? `${text}/10` : text}</span>;
}

export async function SessionReport({ data, viewerName }: { data: SessionReportData; viewerName?: string }) {
  const t = await getTranslations('kpi');
  const ct = await getTranslations('common');
  const rt = await getTranslations('redirections');
  const fmt = await getFormatter();
  const locale = await getLocale();
  const { kpis, counts } = data;
  const num = (v: number) => formatKpiNumber(fmt, v);
  const kpiRows: { label: string; kpi: KpiResult; unit: 'percent' | 'score' | 'count'; denLabel: string }[] = [
    { label: t('kpi1'), kpi: kpis.completion, unit: 'percent', denLabel: t('denPresent') },
    { label: t('kpi2'), kpi: kpis.testAverage, unit: 'score', denLabel: t('denTestTakers') },
    { label: t('kpi3'), kpi: kpis.onTask, unit: 'percent', denLabel: t('denValidObs') },
    { label: t('kpi4'), kpi: kpis.alerts, unit: 'count', denLabel: t('denPresent') },
  ];

  return <div className="space-y-5">
    <Card>
      <p className="flex items-center gap-2 text-sm font-semibold text-brand-800 dark:text-brand-300"><Logo locale={locale} size={36} variant="mark" decorative />{appName(locale)} · {schoolName(locale)}</p>
      <h1 className="text-3xl font-bold">{t('reportTitle')}</h1>
      <p className="mt-2 text-muted">{data.session.lesson_title} · {fmt.dateTime(new Date(`${data.session.session_date}T00:00:00`), { dateStyle: 'medium' })}{viewerName ? ` · ${t('preparedBy')}: ${viewerName}` : ''}</p>
    </Card>

    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('kpiSection')}</h2>
      {data.missing.attendance && <p role="alert" className="rounded-xl border border-warning-700 p-3 font-semibold">{t('missingAttendance')}</p>}
      <div className="overflow-x-auto"><table className="w-full text-start">
        <thead><tr><th className="p-2">{t('indicator')}</th><th className="p-2">{t('value')}</th><th className="p-2">{t('fraction')}</th></tr></thead>
        <tbody>
          {kpiRows.map((row) => (
            <tr key={row.label} className="border-t border-line">
              <td className="p-2 font-semibold">{row.label}</td>
              <td className="p-2 text-lg"><KpiValue fmt={fmt} notAvailableLabel={ct('notAvailable')} kpi={row.kpi} unit={row.unit} /></td>
              <td className="p-2"><span dir="ltr">({num(row.kpi.numerator)} / {num(row.kpi.denominator)})</span> · {row.denLabel}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </Card>

    <Card className="space-y-2">
      <h2 className="text-xl font-bold">{t('approvalSection')}</h2>
      {data.session.approved_at
        ? <p className="font-semibold">{t('approvedStatus')} · {fmt.dateTime(new Date(data.session.approved_at), { dateStyle: 'medium', timeStyle: 'short' })}</p>
        : <p>{t('notApproved')}</p>}
      {data.approvals.map((approval, index) => (
        <p key={index}><Badge>{approval.decision === 'approved' ? t('approvedStatus') : t('rejectedStatus')}</Badge> <span className="text-sm text-muted">{fmt.dateTime(new Date(approval.created_at), { dateStyle: 'medium' })}</span>{approval.note ? ` · ${approval.note}` : ''}</p>
      ))}
      {!!data.auditHistory.length && <div className="space-y-1 border-t border-line pt-2">
        <h3 className="font-bold">{t('auditHistory')}</h3>
        {data.auditHistory.map((entry) => {
          const oldScore = (entry.old as { score?: unknown } | null)?.score;
          const newScore = (entry.new as { score?: unknown } | null)?.score;
          return <p key={entry.id} className="text-sm">
            <span dir="ltr">{fmt.dateTime(new Date(entry.created_at), { dateStyle: 'medium', timeStyle: 'short' })}</span>
            {' '}· {entry.table_name} · {entry.reason}
            {typeof oldScore === 'number' || typeof newScore === 'number'
              ? <span dir="ltr"> ({typeof oldScore === 'number' ? formatKpiNumber(fmt, oldScore) : '—'} → {typeof newScore === 'number' ? formatKpiNumber(fmt, newScore) : '—'})</span>
              : null}
          </p>;
        })}
      </div>}
    </Card>

    <Card className="space-y-2">
      <h2 className="text-xl font-bold">{t('attendanceSection')}</h2>
      {data.missing.attendance ? <p role="alert" className="font-semibold">{t('missingAttendance')}</p> : (
        <p>{t('presentCount')}: <span dir="ltr">{num(counts.present)}</span> · {t('absentCount')}: <span dir="ltr">{num(counts.absent)}</span> · {t('notRecordedCount')}: <span dir="ltr">{num(counts.notRecorded)}</span> · {t('completedCount')}: <span dir="ltr">{num(counts.completed)}</span></p>
      )}
    </Card>

    <Card className="space-y-2">
      <h2 className="text-xl font-bold">{t('scoresSection')}</h2>
      {data.missing.scores ? <p role="alert" className="font-semibold">{t('missingScores')}</p> : (
        <div className="overflow-x-auto"><table className="w-full text-start">
          <thead><tr><th className="p-2">{t('studentCode')}</th><th className="p-2">{t('scoreLabel')}</th></tr></thead>
          <tbody>{data.scoreRows.map((row) => (
            <tr key={row.studentId} className="border-t border-line">
              <td className="p-2" dir="ltr">{row.code}</td>
              <td className="p-2"><span dir="ltr">{num(row.score)}/10</span></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>

    <Card className="space-y-2">
      <h2 className="text-xl font-bold">{t('observationsSection')}</h2>
      {data.missing.observations ? <p role="alert" className="font-semibold">{t('missingObservations')}</p> : (
        <p>{t('observationsCounts')}: <span dir="ltr">{num(data.observationCounts.onTask)} / {num(data.observationCounts.onTask + data.observationCounts.offTask)}</span></p>
      )}
    </Card>

    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('alertsSection')}</h2>
      <div className="flex flex-wrap gap-2">
        <Badge>{rt('counted')}: <span dir="ltr">{num(data.alertSummary.counted)}</span></Badge>
        <Badge>{rt('groupAlerts')}: <span dir="ltr">{num(data.alertSummary.group)}</span></Badge>
        <Badge>{rt('excludedAlerts')}: <span dir="ltr">{num(data.alertSummary.excluded)}</span></Badge>
        <Badge>{rt('outsideAlerts')}: <span dir="ltr">{num(data.alertSummary.outside)}</span></Badge>
      </div>
      {data.alerts.map((alert) => (
        <article key={alert.id} className="rounded-xl border border-line p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span dir="ltr">{alert.at_time.slice(0, 8)}</span>
            <span>{alert.is_group ? rt('group') : `${rt('student')}: ${alert.student_code ?? '—'}`}</span>
            <Badge>{rt(classifyAlert(alert) === 'counted' ? 'counted' : classifyAlert(alert) === 'group' ? 'groupAlerts' : classifyAlert(alert) === 'excluded' ? 'excludedAlerts' : 'outsideAlerts')}</Badge>
          </p>
          <p className="mt-1 whitespace-pre-wrap">{alert.reason}</p>
        </article>
      ))}
      {!data.alerts.length && <p className="text-muted">{rt('noAlerts')}</p>}
    </Card>
  </div>;
}
