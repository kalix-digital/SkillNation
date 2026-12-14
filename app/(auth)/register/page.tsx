import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AuthPillLink, AuthShell } from '@/components/auth/auth-shell';
import { AuthIcon, type AuthIconName } from '@/components/auth/auth-icons';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = { title: 'Create your account' };

/**
 * `/register`, drawn to the Product Owner's mock of 14 December 2026.
 *
 * The mock lists "1000+ courses" and "Get Certified". No course total is published and no course
 * issues a certificate today, so the four cards state what the platform does: real courses, real
 * instructors, saved progress and an instructor community. The figure on the right is a cut-out
 * PNG, so the page surface shows behind him.
 */
const BENEFITS: { icon: AuthIconName; tone: string; title: string; body: string }[] = [
  {
    icon: 'play',
    tone: 'bg-tile-violet',
    title: 'Browse Real Courses',
    body: 'Start a free course as soon as you sign in',
  },
  {
    icon: 'users',
    tone: 'bg-tile-orange',
    title: 'Learn from Instructors',
    body: 'Guidance from people who do the work',
  },
  {
    icon: 'award',
    tone: 'bg-tile-green',
    title: 'Track Your Progress',
    body: 'Your lessons and position are saved',
  },
  {
    icon: 'users',
    tone: 'bg-tile-blue',
    title: 'Join the Community',
    body: 'Teach, refer and grow with others',
  },
];

export default function RegisterPage() {
  return (
    <AuthShell
      topRight={
        <AuthPillLink href="/login" label="Already have an account?">
          Login
          <AuthIcon name="arrowRight" className="h-4 w-4" />
        </AuthPillLink>
      }
      title="Sign Up"
      subtitle="Create your account in seconds and start learning today!"
      hero={
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_100%)] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-ember-from/25">
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
              <path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12Z" />
            </svg>
            Join SkillNation Today
          </p>

          <h2 className="mt-4 text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[3.6rem]">
            Create Your
            <br />
            <span className="bg-headline-accent bg-clip-text text-transparent">Free Account</span>
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-secondary">
            Start your learning journey with real courses, expert instructors and a supportive
            community.
          </p>

          <div className="mt-7 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] sm:items-end">
            <ul className="space-y-3">
              {BENEFITS.map((benefit) => (
                <li
                  key={benefit.title}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-surface-raised/70 px-4 py-3 backdrop-blur-sm"
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${benefit.tone}`}
                  >
                    <AuthIcon name={benefit.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink-primary">{benefit.title}</span>
                    <span className="block text-xs text-ink-secondary">{benefit.body}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="relative mx-auto hidden h-64 w-full max-w-[16rem] items-end justify-center sm:flex lg:h-[21rem] lg:max-w-[19rem]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,rgba(124,58,237,0.9),rgba(255,122,24,0.9),rgba(176,30,143,0.75),rgba(124,58,237,0.9))] opacity-80 blur-[2px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.5),rgba(10,10,15,0.85))]"
              />
              <Image
                src="/images/auth-register.png"
                alt="A smiling new learner holding a laptop and a notebook"
                width={573}
                height={1000}
                priority
                sizes="(min-width: 640px) 260px, 0px"
                className="relative h-full w-auto object-contain object-bottom"
              />
            </div>
          </div>

          <p className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/60 px-5 py-4 text-sm text-ink-secondary">
            <span className="font-bold text-ink-primary">Your Skills. Our Mission.</span> Be part of a growing
            community of learners and achievers.
          </p>
        </div>
      }
      cardFooter={
        <>
          By signing up, you agree to our{' '}
          <Link href="/terms" className="font-semibold text-violet-accent hover:underline">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="font-semibold text-violet-accent hover:underline">
            Privacy Policy
          </Link>
          .
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
