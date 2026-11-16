import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'SkillNation — Learn. Create. Teach. Earn.',
    template: '%s · SkillNation',
  },
  description:
    'SkillNation is a digital learning ecosystem where learners build practical skills and instructors earn from the courses they create.',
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
