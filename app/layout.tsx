import type { Metadata, Viewport } from 'next';
import { Caveat, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { getSiteUrl } from '@/lib/site-url';

const siteUrl = getSiteUrl();

/**
 * Type (Product Owner's 12 December design): Plus Jakarta Sans for every heading and body line — a
 * geometric, tight-tracked sans that stays sharp at display sizes — and Caveat for the single
 * handwritten flourish in the hero. Both are served by `next/font`, so they are self-hosted, they
 * carry no layout shift, and the CSP needs no extra font host.
 */
const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
  weight: ['400', '500', '600', '700', '800'],
});

const script = Caveat({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-script',
  weight: ['600', '700'],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'SkillNation — Learn. Create. Teach. Earn.',
    template: '%s · SkillNation',
  },
  description:
    'SkillNation is a digital learning ecosystem where learners build practical skills and instructors earn from the courses they create.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'SkillNation',
    title: 'SkillNation — Learn. Create. Teach. Earn.',
    description:
      'SkillNation is a digital learning ecosystem where learners build practical skills and instructors earn from the courses they create.',
    url: siteUrl,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#0A0A0F',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${script.variable}`}>
      <body>{children}</body>
    </html>
  );
}
