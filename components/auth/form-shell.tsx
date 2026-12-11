import Link from 'next/link';

export function FormShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  // A `main` landmark, like every other page shell, so screen-reader and skip navigation work
  // (SN-A11Y-001 A11Y-15).
  return (
    <main className="mx-auto w-full max-w-md px-6 py-16">
      <Link href="/" className="text-lg font-extrabold tracking-tight">
        SkillNation<span className="text-ember-from">.</span>
      </Link>
      <h1 className="mt-8 text-2xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-ink-secondary">{subtitle}</p>}
      <div className="mt-6 space-y-4">{children}</div>
      {footer && <div className="mt-6 text-sm text-ink-secondary">{footer}</div>}
    </main>
  );
}

