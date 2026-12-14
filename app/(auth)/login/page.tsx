import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AuthPillLink, AuthShell } from '@/components/auth/auth-shell';
import { AuthIcon, type AuthIconName } from '@/components/auth/auth-icons';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Sign in' };

/**
 * `/login`, drawn to the Product Owner's mock of 14 December 2026.
 *
 * The mock shows Google and Apple buttons and a "Remember me" checkbox. The platform signs in with
 * an email and a password only, and the server sets the session lifetime, so neither is drawn. The
 * figure on the right is a cut-out PNG, so the page surface shows behind him.
 */
const BENEFITS: { icon: AuthIconName; tone: string; title: string; body: string }[] = [
  { icon: 'play', tone: 'bg-tile-violet', title: 'Access Your Courses', body: 'Learn at your own pace' },
  { icon: 'award', tone: 'bg-tile-orange', title: 'Track Your Progress', body: 'See how far you’ve come' },
  { icon: 'rocket', tone: 'bg-tile-green', title: 'Achieve Your Goals', body: 'Build a better future' },
];

export default function LoginPage() {
  return (
    <AuthShell
      topRight={
        <AuthPillLink href="/register" label="Don’t have an account?">
          Sign Up
          <AuthIcon name="arrowRight" className="h-4 w-4" />
        </AuthPillLink>
      }
      title="Welcome Back!"
      subtitle="Sign in to your SkillNation account"
      hero={
        <div className="relative">
          <div className="relative">
            <div className="relative mx-auto flex h-[16rem] w-full max-w-[20rem] items-end justify-center sm:h-[20rem] lg:mx-0 lg:h-[23rem]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,rgba(255,122,24,0.95),rgba(176,30,143,0.85),rgba(124,58,237,0.95),rgba(255,122,24,0.95))] opacity-85 blur-[2px] sm:h-64 sm:w-64"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.5),rgba(10,10,15,0.8))] sm:h-52 sm:w-52"
              />
              <Image
                src="/images/auth-login.png"
                alt="A smiling learner holding a laptop"
                width={694}
                height={1000}
                priority
                sizes="(min-width: 1024px) 380px, 90vw"
                className="relative h-full w-auto object-contain object-bottom"
              />

              <p
                aria-hidden="true"
                className="absolute -right-6 top-0 -rotate-6 font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.85)] sm:text-[1.8rem] lg:-right-10"
              >
                Welcome
                <br />
                <span className="bg-headline-accent bg-clip-text text-transparent">Back!</span>
              </p>
            </div>
          </div>

          <h2 className="mt-2 text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[3.5rem]">
            Log In to
            <br />
            <span className="bg-headline-accent bg-clip-text text-transparent">SkillNation</span>
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-secondary">
            Continue your learning journey and unlock new opportunities.
          </p>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-3">
            {BENEFITS.map((benefit) => (
              <li
                key={benefit.title}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-surface-raised/70 px-3.5 py-3 backdrop-blur-sm"
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${benefit.tone}`}
                >
                  <AuthIcon name={benefit.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-ink-primary">{benefit.title}</span>
                  <span className="block text-[0.7rem] text-ink-secondary">{benefit.body}</span>
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-6 font-script text-2xl font-bold text-ink-primary">
            Learn. Grow. <span className="bg-headline-accent bg-clip-text text-transparent">Achieve More.</span>
          </p>
        </div>
      }
      cardFooter={
        <>
          <p>
            By continuing, you agree to our{' '}
            <Link href="/terms" className="font-semibold text-violet-accent hover:underline">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-semibold text-violet-accent hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-ink-secondary">
            Need Help?
            <Link href="/contact" className="inline-flex items-center gap-1.5 font-semibold text-violet-accent hover:underline">
              <AuthIcon name="users" className="h-4 w-4" />
              Contact Support
            </Link>
          </p>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
