import Link from 'next/link';

/**
 * The SkillNation mark and wordmark (home redesign, 12 December 2026).
 *
 * The Product Owner supplied a flat logo image, but it is white on white: the "Skill" letters are
 * only an outline, so they disappear on the dark surface this site uses. The mark is drawn here as
 * an SVG with the same violet-to-orange gradient, and the wordmark is set in the page font, so both
 * stay sharp at every size until a transparent logo file is supplied.
 */
export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sn-brand-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="45%" stopColor="#D9268F" />
          <stop offset="100%" stopColor="#FF8A1E" />
        </linearGradient>
      </defs>
      <path
        d="M30 11.5C27.4 8.6 23 7 18.6 7.6 13.7 8.2 10 11.6 10 16c0 3.8 2.8 6 7.4 7.4l3.4 1c3.2.9 4.6 1.9 4.6 4 0 2.4-2.4 4-6 4-3.1 0-5.9-1.2-7.8-3.4"
        fill="none"
        stroke="url(#sn-brand-gradient)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path d="M17.5 17.5v9l7-4.5z" fill="#0A0A0F" opacity="0.55" />
    </svg>
  );
}

export function Brand({ className = '' }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2.5 ${className}`}>
      <BrandMark />
      <span className="text-xl font-extrabold tracking-tight text-ink-primary">
        Skill<span className="text-[#FF8A1E]">Nation</span>
      </span>
    </Link>
  );
}
