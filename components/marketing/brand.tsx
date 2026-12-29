import Link from 'next/link';

/**
 * The ednori mark and wordmark.
 *
 * The mark is the ednori spark (owner direction, 29 December 2026): two four-point sparks in the
 * brand's violet-to-orange gradient, one large and one small, with no circle and no letter form.
 * It is drawn as an SVG and the wordmark is set in the page font, so both stay sharp at every size.
 */
export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ednori-brand-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="45%" stopColor="#D9268F" />
          <stop offset="100%" stopColor="#FF8A1E" />
        </linearGradient>
      </defs>
      <g fill="url(#ednori-brand-gradient)">
        <path d="M16.5 2.5 C17.6 10.8 22.2 15.4 30.5 16.5 C22.2 17.6 17.6 22.2 16.5 30.5 C15.4 22.2 10.8 17.6 2.5 16.5 C10.8 15.4 15.4 10.8 16.5 2.5 Z" />
        <path d="M31.5 23 C32.1 27.1 34.4 29.4 38.5 30 C34.4 30.6 32.1 32.9 31.5 37 C30.9 32.9 28.6 30.6 24.5 30 C28.6 29.4 30.9 27.1 31.5 23 Z" />
      </g>
    </svg>
  );
}

export function Brand({ className = '' }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2.5 ${className}`}>
      <BrandMark />
      <span className="text-xl font-extrabold tracking-tight text-ink-primary">
        ednor<span className="text-[#FF8A1E]">i</span>
      </span>
    </Link>
  );
}
