import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';

export default function StaffPage() {
  const t = useTranslations('staff');
  return <><PageHeader title={t('title')} description={t('description')} /><EmptyState /></>;
}
