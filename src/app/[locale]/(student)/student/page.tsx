import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/ui/empty-state';

export default function StudentPage() {
  const t = useTranslations('student');
  return <><h1 className="text-3xl font-bold">{t('title')}</h1><p className="my-4 text-slate-600">{t('description')}</p><EmptyState /></>;
}
