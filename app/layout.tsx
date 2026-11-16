import type { Metadata, Viewport } from 'next';
import './globals.css';
import { getSiteUrl } from '@/lib/site-url';

const siteUrl = getSiteUrl();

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
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
