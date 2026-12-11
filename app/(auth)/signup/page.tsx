import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthCard } from '@/components/auth/AuthCard';
import { SignupForm } from '@/components/auth/SignupForm';

export default async function SignupPage() {
  const t = await getTranslations('auth.signup');

  return (
    <AuthCard
      title={t('title')}
      subtitle={t('subtitle')}
      footer={
        <>
          {t('footerPrompt')}{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t('footerLink')}
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthCard>
  );
}
