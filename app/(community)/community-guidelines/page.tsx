import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { communityEnabled } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Community Guidelines',
  description:
    'Plain-language summary of the SkillNation Community Guidelines and Moderation Policy: what is welcome, what is not allowed, how reporting and moderation work, and how to appeal.',
};

/**
 * `/community-guidelines` (SN-UIS-001 §3.12, SN-FS-COM-001 §5, SN-LEG-006). Public plain-language
 * summary of the Community Guidelines and Moderation Policy with links to report and appeal.
 */
export default async function CommunityGuidelinesPage() {
  if (!(await communityEnabled())) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">SkillNation Community</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
        Community Guidelines and Moderation Policy
      </h1>
      <p className="mt-2 text-sm text-ink-secondary">
        This page is a plain-language summary. It applies to every group, post and comment in{' '}
        <Link href="/communities" className="underline">
          Community
        </Link>
        . Last updated with version 1.0 of the policy.
      </p>

      <section className="mt-6 space-y-4 text-sm leading-relaxed text-ink-secondary">
        <div>
          <h2 className="text-base font-bold text-ink-primary">What Community is for</h2>
          <p className="mt-1">
            Moderated interest groups where learners help each other with study, career and creative
            work. Groups are created and published by the SkillNation team. There is no global feed, no
            direct messaging and no file uploads in posts or comments.
          </p>
        </div>
        <div>
          <h2 className="text-base font-bold text-ink-primary">Who can write</h2>
          <p className="mt-1">
            Anyone can read. Signed-in, email-verified learners aged 18 or over can post, comment, mark
            Helpful and follow a group after accepting these guidelines. Under-18 accounts read only and
            can still report content.
          </p>
        </div>
        <div>
          <h2 className="text-base font-bold text-ink-primary">What is not allowed</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Harassment, bullying, hate speech, threats or violence</li>
            <li>Sexual content, and any sexual content involving minors</li>
            <li>Spam, scams, fraud or illegal goods</li>
            <li>Personal data of other people, impersonation or copyright infringement</li>
            <li>Content that breaks Nigerian law</li>
          </ul>
        </div>
        <div>
          <h2 className="text-base font-bold text-ink-primary">Reporting</h2>
          <p className="mt-1">
            Every post and comment has a Report control. Choose a category and add detail if you wish.
            Three different reports hide the item pending review. Your name is never shown to the author.
            Repeated abusive reports can themselves be reviewed.
          </p>
        </div>
        <div>
          <h2 className="text-base font-bold text-ink-primary">Moderation</h2>
          <p className="mt-1">
            Moderators and Administrators can hide or remove content, warn the author, mute Community
            writing for 24 hours, 7 days or 30 days, or ban Community writing until an Administrator
            restores it. Community restrictions never change course access or your account. Every action
            records a reason and goes into the audit log.
          </p>
        </div>
        <div>
          <h2 className="text-base font-bold text-ink-primary">Appeals</h2>
          <p className="mt-1">
            You can appeal a removal or a Community restriction once inside 14 days. An Administrator who
            did not make the original decision will decide the appeal. The original decision stays in
            force until then.
          </p>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/contact?topic=community-appeal"
          className="rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-ember-from"
        >
          Report a problem or appeal
        </Link>
        <Link
          href="/communities"
          className="rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-ember-from"
        >
          Back to Community
        </Link>
      </div>
    </div>
  );
}
