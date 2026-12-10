import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/lib/auth';
import { ChangePasswordForm } from '@/features/auth/components/ActionForms';
export default async function ChangePasswordPage() { await requireRole('admin','teacher','observer','supervisor'); const t = await getTranslations('passwordChange'); return <div className="space-y-5"><h1 className="text-3xl font-bold">{t('title')}</h1><p>{t('description')}</p><ChangePasswordForm /></div>; }
