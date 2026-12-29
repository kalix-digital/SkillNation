import Link from 'next/link';

/**
 * The ednori mark and wordmark.
 *
 * The mark is the ednori book-play (owner direction, 29 December 2026): an open book in the
 * brand's violet-to-pink-to-orange gradient, with a play triangle cut out of its centre, so the
 * learning side (the book) and the media side (the play control) read as one form. It has no
 * circle and no letter shape. It is drawn as an SVG and the wordmark is set in the page font, so
 * both stay sharp at every size.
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
        <mask id="ednori-brand-mask">
          <rect width="40" height="40" fill="#fff" />
          <path d="M15.5 12.8 L15.5 27.2 L28 20 Z" fill="#000" />
        </mask>
      </defs>
      <g fill="url(#ednori-brand-gradient)" mask="url(#ednori-brand-mask)">
        <path d="M19 9.2 C15 6.4 9 5.4 4 6.4 L4 31.2 C9 30.2 15 31.2 19 34 Z" />
        <path d="M21 9.2 C25 6.4 31 5.4 36 6.4 L36 31.2 C31 30.2 25 31.2 21 34 Z" />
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
