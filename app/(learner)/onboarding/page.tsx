import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { readAccountDateOfBirth } from '@/lib/auth/account-status';
import { OnboardingForm } from '@/components/onboarding/onboarding-form';

export const metadata = { title: 'Complete your profile' };
export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/onboarding');
  if (!actor.emailVerified) redirect('/confirm-email');
  const dateOfBirth = actor.dateOfBirth ?? (await readAccountDateOfBirth(actor.id));
  if (dateOfBirth) redirect('/dashboard');

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Complete your profile</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Enter your date of birth. SkillNation uses it to confirm you are old enough to use AI.
        No other personal details are collected.
      </p>
      <div className="mt-6">
        <OnboardingForm />
      </div>
    </div>
  );
}
