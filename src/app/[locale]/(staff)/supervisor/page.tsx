import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { Card } from '@/components/ui/card';
export default async function SupervisorPage() { await requireRole('supervisor'); const t = await getTranslations('supervisor'); return <Card><h1 className="text-3xl font-bold">{t('title')}</h1><p className="mt-3">{t('description')}</p></Card>; }
