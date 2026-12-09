import type { SupabaseClient } from '@supabase/supabase-js';
import { OnboardingDraftSchema, OnboardingSchema } from '@/lib/validation/onboarding';
import { mapUserProfileRow } from '@/lib/supabase/profile';
import { resolveSplit } from '@/lib/training/safety-validators';
import type { Database, OnboardingDraft, UserProfile } from '@/types';

export function isOnboardingComplete(profile: UserProfile): boolean {
  if (profile.onboarding?.workingCopy) return false;
  const parsed = OnboardingSchema.safeParse(profile.onboarding);
  if (!parsed.success || !parsed.data.reviewConfirmedAt) return false;
  const split = resolveSplit(parsed.data.availability.daysPerWeek, parsed.data.preferredSplit);
  return split.ok || parsed.data.splitConflictAcknowledged === true;
}

export async function updateOnboarding(
  supabase: SupabaseClient<Database>,
  userId: string,
  onboardingData: OnboardingDraft,
  expectedUpdatedAt?: string
): Promise<UserProfile> {
  const onboarding = OnboardingDraftSchema.parse(onboardingData);
  if (onboarding.reviewConfirmedAt) {
    if (onboarding.workingCopy) throw new Error('Review cannot be confirmed while edits are in progress.');
    const complete = OnboardingSchema.parse(onboarding);
    if (!resolveSplit(complete.availability.daysPerWeek, complete.preferredSplit).ok &&
        !complete.splitConflictAcknowledged) {
      throw new Error('Resolve the split conflict before confirming onboarding.');
    }
  }
  let query = supabase
    .from('user_profiles')
    .update({
      onboarding,
      ...(onboarding.experienceLevel && { experience_level: onboarding.experienceLevel }),
      ...(onboarding.injuries && { injuries: onboarding.injuries }),
    })
    .eq('id', userId);

  if (expectedUpdatedAt) query = query.eq('updated_at', expectedUpdatedAt);
  const { data, error } = await query.select('*').single();

  if (error) {
    console.error('Error updating onboarding data:', error.message);
    throw new Error('Failed to update onboarding data', { cause: error });
  }

  return mapUserProfileRow(data);
}
