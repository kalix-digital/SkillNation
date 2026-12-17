import Link from 'next/link';
import { Brand } from '@/components/marketing/brand';

/**
 * Marketing footer (Product Owner redesign, 12 December 2026).
 *
 * The mock's five social icons are not drawn: there are no SkillNation social accounts to link to
 * yet, and an icon that goes nowhere is a dead link. Every link below opens a page that exists.
 */
const QUICK_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/courses', label: 'Courses' },
  { href: '/instructors', label: 'Instructors' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
] as const;

const RESOURCES = [
  { href: '/blog', label: 'Blog' },
  { href: '/faq', label: 'FAQ' },
  { href: '/help', label: 'Help Centre' },
  { href: '/teach', label: 'Teach on SkillNation' },
  { href: '/terms', label: 'Terms & Conditions' },
  { href: '/privacy', label: 'Privacy Policy' },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-white/10 bg-surface-base">
      <div className="mx-auto grid max-w-page gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.2fr_1fr_1fr_1.2fr]">
        <div>
          <Brand />
          <p className="mt-3 max-w-xs text-sm text-ink-muted">Learn. Create. Calculate. Discover. Grow.</p>
        </div>

        <nav aria-label="Quick links">
          <h2 className="text-sm font-semibold text-ink-primary">Quick Links</h2>
          <ul className="mt-4 space-y-2 text-sm text-ink-muted">
            {QUICK_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="hover:text-ink-primary">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Resources">
          <h2 className="text-sm font-semibold text-ink-primary">Resources</h2>
          <ul className="mt-4 space-y-2 text-sm text-ink-muted">
            {RESOURCES.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="hover:text-ink-primary">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-sm font-semibold text-ink-primary">Stay Connected</h2>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">
            Empowering learners worldwide with quality education and skills for a better future.
          </p>
          <Link
            href="/register"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-semibold text-surface-base"
          >
            Start Learning Now
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </Link>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-page flex-col gap-3 px-5 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© 2026 Kalix Digital Solutions. All rights reserved.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-ink-primary">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-ink-primary">
              Terms &amp; Conditions
            </Link>
            <Link href="/refunds" className="hover:text-ink-primary">
              Refund Policy
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
