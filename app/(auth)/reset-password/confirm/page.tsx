import { getTranslations } from 'next-intl/server';
import { AuthCard } from '@/components/auth/AuthCard';
import { ResetConfirmForm } from '@/components/auth/ResetConfirmForm';

export default async function ResetPasswordConfirmPage() {
  const t = await getTranslations('auth.resetConfirm');

  return (
    <AuthCard title={t('title')} subtitle={t('subtitle')}>
      <ResetConfirmForm />
    </AuthCard>
  );
}
