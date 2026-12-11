import { getTranslations } from 'next-intl/server';

export default async function Loading() {
  const t = await getTranslations('program');
  return <main className="mx-auto w-full max-w-4xl p-5 sm:p-8"><p role="status">{t('loading')}</p></main>;
}
