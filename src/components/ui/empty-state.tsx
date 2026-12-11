import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Card } from './card';

export function EmptyState({ title, description, icon, action }: {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  const t = useTranslations('ui');
  const common = useTranslations('common');
  return <Card className="text-center">
    <div aria-hidden="true" className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-brand-50 text-2xl font-bold text-brand-800 dark:bg-white/10 dark:text-brand-100">{icon ?? '○'}</div>
    <p className="mb-2 text-lg font-bold">{title ?? t('emptyTitle')}</p>
    <p className="text-muted">{description ?? t('emptyDescription')}</p>
    <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{common('notAvailable')}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </Card>;
}
