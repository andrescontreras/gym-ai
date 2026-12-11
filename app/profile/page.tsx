import { getFormatter, getTranslations } from 'next-intl/server';
import { ProfileView } from '@/components/auth/ProfileView';
import { Card } from '@/components/shared/Card';
import { requireUser } from '@/lib/supabase/auth';
import { getUserProfile } from '@/lib/supabase/profile';
import { createClient } from '@/lib/supabase/server';

export default async function ProfilePage() {
  const user = await requireUser();
  const supabase = await createClient();
  const profile = await getUserProfile(supabase, user.id);
  const t = await getTranslations('auth.profile');
  const format = await getFormatter();

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold text-on-surface">{t('title')}</h1>
      <Card padding="md">
        <ProfileView
          email={user.email}
          name={profile?.name ?? user.name}
          joinedAt={format.dateTime(new Date(profile?.createdAt ?? user.createdAt), {
            dateStyle: 'long',
          })}
          units={profile?.units ?? null}
        />
      </Card>
    </main>
  );
}
