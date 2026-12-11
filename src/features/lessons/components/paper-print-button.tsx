'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui';

export function PaperPrintButton() {
  const t = useTranslations('planning');
  return <Button type="button" variant="secondary" onClick={() => window.print()}>{t('printForms')}</Button>;
}
