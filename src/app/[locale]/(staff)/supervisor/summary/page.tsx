import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/card';
import { getComparisonData } from '@/features/kpi/queries';
import { ComparisonViewSection } from '@/features/kpi/components/comparison';
import { describeFilters, parseDashboardFilters } from '@/features/reports/filters';
import { PaperPrintButton } from '@/features/lessons/components/paper-print-button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { appName, schoolName } from '@/config/app';
import { Logo } from '@/components/brand/logo';
import { getLocale } from 'next-intl/server';

// FR-28 printable summary (browser Save-as-PDF friendly).
export default async function SupervisorSummaryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireRole('supervisor', 'admin');
  const filters = parseDashboardFilters(await searchParams);
  const supabase = await createClient();
  let allowed = false;
  if (filters.classId) {
    if (user.role === 'admin') {
      allowed = true;
    } else {
      const { data: assignment } = await supabase.from('class_assignments')
        .select('profile_id').eq('profile_id', user.id).eq('class_id', filters.classId).eq('role', 'supervisor').maybeSingle();
      allowed = !!assignment;
    }
  }
  if (!allowed && filters.classId) notFound();
  const comparison = filters.classId ? await getComparisonData(filters.classId, { from: filters.from, to: filters.to }) : null;
  const t = await getTranslations('reports');
  const st = await getTranslations('supervisor');
  const ct = await getTranslations('common');
  const locale = await getLocale();
  const fmt = await getFormatter();
  return <main className="space-y-5 bg-surface text-black print:text-black">
    <div className="print:hidden"><Breadcrumbs ariaLabel={ct('breadcrumb')} items={[{ label: st('title'), href: '/supervisor' }, { label: t('summaryTitle') }]} /></div>
    <p className="flex items-center gap-2 font-bold"><Logo locale={locale} size={36} variant="mark" decorative />{appName(locale)} · {schoolName(locale)}</p>
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div>
        <h1 className="text-2xl font-bold">{t('summaryTitle')}</h1>
        <p className="text-muted">{fmt.dateTime(new Date(), { dateStyle: 'medium', timeStyle: 'short' })}</p>
        <p className="text-sm text-muted" dir="ltr">{describeFilters(filters)}</p>
      </div>
      <div className="flex gap-2 print:hidden">
        <PaperPrintButton />
        <Link className="min-h-12 content-center underline" href="/supervisor">{t('backToDashboard')}</Link>
      </div>
    </div>
    {comparison
      ? <ComparisonViewSection data={comparison} />
      : <Card><p>{t('chooseClassFirst')}</p></Card>}
    <style>{`@media print { body { background: white !important; } }`}</style>
  </main>;
}
