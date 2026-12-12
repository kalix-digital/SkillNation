/**
 * The auth screens' shell. `FormShell` already provides the `main` landmark (A11Y-15), so this
 * wrapper is a plain box: a second `main` here nested one landmark inside another on all six auth
 * pages (found on the deployed site, 12 December 2026).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen">{children}</div>;
}
