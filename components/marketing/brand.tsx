import Link from 'next/link';

/**
 * The ednori mark and wordmark.
 *
 * The mark is a lowercase "e" drawn as an SVG in the brand's violet-to-orange gradient with an
 * orange spark, and the wordmark is set in the page font, so both stay sharp at every size.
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
      <path
        d="M30.5 21.5H10.5c0-5.5 4.1-9.5 10-9.5s10 3.7 10 9.5c0 5.8-4.2 9.5-10 9.5-3.9 0-7.4-1.4-10-4.2"
        fill="none"
        stroke="url(#ednori-brand-gradient)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="33" cy="8" r="3.2" fill="#FF8A1E" />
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
