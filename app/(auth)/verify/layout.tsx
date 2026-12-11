import type { ReactNode } from 'react';

export const metadata = {
  title: 'Email verification',
  robots: { index: false, follow: false },
};

export default function VerifyLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
