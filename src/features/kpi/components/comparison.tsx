import { getFormatter, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { formatKpiNumber, KpiValue } from './session-report';
import type { ComparisonData, ComparisonView, SessionKpis } from '../queries';
import type { KpiResult } from '../kpi';

type RowDef = { key: keyof SessionKpis; labelKey: string; unit: 'percent' | 'score' | 'count' };

async function ComparisonTable({ view, title, cohortSize }: { view: ComparisonView; title: string; cohortSize?: number }) {
  const t = await getTranslations('kpi');
  const ct = await getTranslations('common');
  const fmt = await getFormatter();
  const rows: RowDef[] = [
    { key: 'completion', labelKey: 'kpi1', unit: 'percent' },
    { key: 'testAverage', labelKey: 'kpi2', unit: 'score' },
    { key: 'onTask', labelKey: 'kpi3', unit: 'percent' },
    { key: 'alerts', labelKey: 'kpi4', unit: 'count' },
  ];
  const diffText = (value: number | null) => (value == null ? ct('notAvailable') : <span dir="ltr">{value > 0 ? '+' : ''}{formatKpiNumber(fmt, value)}</span>);
  const denText = (kpi: KpiResult) => <span dir="ltr">({formatKpiNumber(fmt, kpi.numerator)} / {formatKpiNumber(fmt, kpi.denominator)})</span>;

  return <Card className="space-y-3">
    <h3 className="text-lg font-bold">{title}</h3>
    {cohortSize != null && <p className="text-slate-600">{t('pairedCohortSize')}: <span dir="ltr">{formatKpiNumber(fmt, cohortSize)}</span></p>}
    <div className="overflow-x-auto"><table className="w-full text-start">
      <thead><tr>
        <th className="p-2">{t('indicator')}</th>
        <th className="p-2">{t('pre')}</th>
        <th className="p-2">{t('post')}</th>
        <th className="p-2">{t('difference')}</th>
      </tr></thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-slate-200">
            <td className="p-2 font-semibold">{t(row.labelKey)}</td>
            <td className="p-2"><KpiValue fmt={fmt} notAvailableLabel={ct('notAvailable')} kpi={view.pre[row.key]} unit={row.unit} /> {denText(view.pre[row.key])}</td>
            <td className="p-2"><KpiValue fmt={fmt} notAvailableLabel={ct('notAvailable')} kpi={view.post[row.key]} unit={row.unit} /> {denText(view.post[row.key])}</td>
            <td className="p-2">{diffText(view.differences[row.key])}{row.unit === 'percent' && view.differences[row.key] != null ? ` ${t('percentagePoints')}` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
    <p className="font-semibold">
      {t('reduction')}: {view.alertReduction.status === 'ok' && view.alertReduction.value != null
        ? <span dir="ltr">{formatKpiNumber(fmt, view.alertReduction.value)}%</span>
        : ct('notAvailable')}
    </p>
  </Card>;
}

export async function ComparisonViewSection({ data }: { data: ComparisonData }) {
  const t = await getTranslations('kpi');
  if (!data.all || !data.paired) {
    return <Card><h2 className="text-xl font-bold">{t('comparisonTitle')}</h2><p role="alert" className="mt-2 font-semibold">{t('missingPair')}</p></Card>;
  }
  return <div className="space-y-4">
    <h2 className="text-2xl font-bold">{t('comparisonTitle')}</h2>
    <ComparisonTable view={data.all} title={t('allPresentView')} />
    <ComparisonTable view={data.paired} title={t('pairedView')} cohortSize={data.paired.cohortSizes.completion} />
    <p className="text-sm text-slate-600">{t('referenceNote')}</p>
  </div>;
}
