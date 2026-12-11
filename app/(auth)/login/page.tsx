import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthCard } from '@/components/auth/AuthCard';
import { LoginForm } from '@/components/auth/LoginForm';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getNotice(params: Awaited<SearchParams>) {
  if (firstValue(params.reason) === 'expired') return 'expired';
  if (firstValue(params.reset) === 'success') return 'resetSuccess';
  if (firstValue(params.loggedOut) === '1') return 'loggedOut';
  return undefined;
}

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const t = await getTranslations('auth.login');

  return (
    <AuthCard
      title={t('title')}
      subtitle={t('subtitle')}
      footer={
        <>
          {t('footerPrompt')}{' '}
          <Link href="/signup" className="font-medium text-primary hover:underline">
            {t('footerLink')}
          </Link>
        </>
      }
    >
      <LoginForm next={firstValue(params.next)} notice={getNotice(params)} />
    </AuthCard>
  );
}
