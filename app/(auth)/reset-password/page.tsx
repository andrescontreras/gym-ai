import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthCard } from '@/components/auth/AuthCard';
import { ResetRequestForm } from '@/components/auth/ResetRequestForm';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const { error } = await searchParams;
  const t = await getTranslations('auth.resetRequest');

  return (
    <AuthCard
      title={t('title')}
      subtitle={t('subtitle')}
      footer={
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t('backToLogin')}
        </Link>
      }
    >
      <ResetRequestForm linkInvalid={error === 'INVALID_RESET_TOKEN'} />
    </AuthCard>
  );
}
