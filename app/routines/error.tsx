'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

export default function Error({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  const t = useTranslations('program');
  useEffect(() => {
    console.error('Error displaying saved routines:', error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-5 sm:p-8">
      <p role="alert">{t('loadError')}</p>
      <div className="flex gap-4">
        <button type="button" className="underline" onClick={unstable_retry}>{t('retry')}</button>
        <Link className="underline" href="/routines">{t('backToPlans')}</Link>
      </div>
    </main>
  );
}
