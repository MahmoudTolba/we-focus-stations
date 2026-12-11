import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getRecentRedirections } from '@/features/redirections/queries';
import { classifyAlert } from '@/features/redirections/classification';
import { getRecentQualitativeNotes } from '@/features/notes/queries';
import { getRecentEvidence } from '@/features/evidence/queries';

export default async function SupervisorPage() {
  await requireRole('supervisor');
  const t = await getTranslations('supervisor');
  const rt = await getTranslations('redirections');
  const nt = await getTranslations('notes');
  const et = await getTranslations('evidence');
  const [alerts, notes, evidence] = await Promise.all([
    getRecentRedirections(), getRecentQualitativeNotes(), getRecentEvidence(),
  ]);
  return <div className="space-y-5">
    <Card><h1 className="text-3xl font-bold">{t('title')}</h1><p className="mt-3">{t('description')}</p></Card>

    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{t('recentAlerts')}</h2>
      {alerts.map((alert) => (
        <article key={alert.id} className="rounded-xl border border-slate-200 p-3">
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
        <article key={note.id} className="rounded-xl border border-slate-200 p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Badge>{nt(`axis.${note.axis}`)}</Badge>
            {note.student_code && <span>{note.student_code}</span>}
            <span className="text-sm font-normal text-slate-600">{note.created_at.slice(0, 10)}</span>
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
        <article key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3">
          <Badge>{et(`kind.${item.kind}`)}</Badge>
          {item.student_code && <span className="font-semibold">{item.student_code}</span>}
          {item.no_improvement && <Badge>{et('noImprovementBadge')}</Badge>}
          {item.signed_url && <a className="underline" href={item.signed_url} target="_blank" rel="noreferrer">{et('openFile')}</a>}
          <span className="text-sm text-slate-600">{item.created_at.slice(0, 10)}</span>
          {item.suggested_changes && <p className="w-full whitespace-pre-wrap"><strong>{et('suggestedChanges')}:</strong> {item.suggested_changes}</p>}
        </article>
      ))}
      {!evidence.length && <p>{t('noRecords')}</p>}
    </Card>
  </div>;
}
