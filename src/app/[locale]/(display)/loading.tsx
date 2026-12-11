import { getTranslations } from 'next-intl/server';
import { PageSkeleton } from '@/components/ui/page-skeleton';

export default async function DisplayLoading() {
  const t = await getTranslations('common');
  return <div role="status" className="p-8"><span className="sr-only">{t('loading')}</span><PageSkeleton dark /></div>;
}
