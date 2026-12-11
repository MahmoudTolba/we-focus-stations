import { getTranslations } from 'next-intl/server';
import { PageSkeleton } from '@/components/ui/page-skeleton';

export default async function StudentLoading() {
  const t = await getTranslations('common');
  return <div role="status"><span className="sr-only">{t('loading')}</span><PageSkeleton /></div>;
}
