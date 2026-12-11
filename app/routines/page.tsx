import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/supabase/auth';
import { getPlans } from '@/lib/supabase/plans';
import { createClient } from '@/lib/supabase/server';

export default async function RoutinesPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const [plans, t] = await Promise.all([getPlans(supabase, user.id), getTranslations('program')]);

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-5 sm:p-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">{t('listTitle')}</h1>
        <p className="text-muted-foreground">{t('savedDescription')}</p>
      </header>
      {plans.length === 0 ? (
        <p className="rounded-lg border border-border p-6">{t('noPlans')}</p>
      ) : (
        <ul className="grid gap-3">
          {plans.map((plan) => (
            <li key={plan.id}>
              <Link href={`/routines/${plan.id}`} className="block rounded-lg border border-border p-5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <h2 className="text-lg font-semibold">{plan.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t('duration', { count: plan.durationWeeks })}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
