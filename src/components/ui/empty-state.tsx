import { useTranslations } from 'next-intl';
import { Card } from './card';

export function EmptyState({ title, description }: { title?: string; description?: string }) {
  const t = useTranslations('ui');
  const common = useTranslations('common');
  return <Card className="text-center">
    <p className="mb-2 text-lg font-bold">{title ?? t('emptyTitle')}</p>
    <p className="text-slate-600">{description ?? t('emptyDescription')}</p>
    <p className="mt-4 text-sm font-semibold text-slate-700">{common('notAvailable')}</p>
  </Card>;
}
