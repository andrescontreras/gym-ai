import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { ProgramView } from '@/components/training/program-view';
import { requireUser } from '@/lib/supabase/auth';
import { getPlan } from '@/lib/supabase/plans';
import { createClient } from '@/lib/supabase/server';

export default async function RoutineDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const t = await getTranslations('program');
  const supabase = await createClient();
  const plan = z.uuid().safeParse(id).success ? await getPlan(supabase, user.id, id) : null;

  if (!plan) {
    return (
      <main className="mx-auto w-full max-w-4xl space-y-4 p-5 sm:p-8">
        <h1 className="text-2xl font-semibold">{t('notFound')}</h1>
        <Link className="underline" href="/routines">{t('backToPlans')}</Link>
      </main>
    );
  }

  return (
    <ProgramView plan={plan} />
  );
}
