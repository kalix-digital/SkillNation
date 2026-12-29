import Link from 'next/link';

/**
 * The ednori mark and wordmark.
 *
 * The mark is the ednori bloom (P8-11 follow-up, 29 December 2026): three curved petals in the
 * brand's violet-to-orange gradient turn around an orange centre. It is drawn as an SVG and is
 * not a letter, and the wordmark is set in the page font, so both stay sharp at every size.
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
        <path d="M20 17 C 11 15 9 7 20 3 C 26 9 26 14 20 17 Z" />
        <path d="M20 17 C 11 15 9 7 20 3 C 26 9 26 14 20 17 Z" transform="rotate(120 20 20)" />
        <path d="M20 17 C 11 15 9 7 20 3 C 26 9 26 14 20 17 Z" transform="rotate(240 20 20)" />
      </g>
      <circle cx="20" cy="20" r="2.4" fill="#FF8A1E" />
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
