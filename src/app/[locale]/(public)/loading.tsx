import { getTranslations } from 'next-intl/server';
import { PageSkeleton } from '@/components/ui/page-skeleton';

export default async function PublicLoading() {
  const t = await getTranslations('common');
  return <div role="status" className="mx-auto max-w-xl px-4 py-8"><span className="sr-only">{t('loading')}</span><PageSkeleton /></div>;
}
