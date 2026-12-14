/**
 * The brand mark from the Product Owner's learner mock (14 December 2026): an "S" drawn as two
 * gradient strokes, then the wordmark. It is inline SVG so it scales with the sidebar and keeps the
 * ember and violet brand colours without an image request.
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 40 40" aria-hidden="true" className="h-9 w-9 shrink-0">
        <defs>
          <linearGradient id="logo-ember" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFA53D" />
            <stop offset="100%" stopColor="#FF5A1F" />
          </linearGradient>
          <linearGradient id="logo-violet" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
        </defs>
        <path
          d="M31 12.5C28.6 8.9 24.5 6.8 19.9 7.2c-5.4.4-9.4 4-9.4 8.6 0 4.3 3.3 6.6 8.6 7.9"
          fill="none"
          stroke="url(#logo-ember)"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M18.9 23.7c5.3 1.3 8.6 3.6 8.6 7.9 0 4.6-4 8.2-9.4 8.6-4.6.4-8.7-1.7-11.1-5.3"
          fill="none"
          stroke="url(#logo-violet)"
          strokeWidth="5.5"
          strokeLinecap="round"
          transform="translate(0 -3.5)"
        />
      </svg>
      <span className={compact ? 'sr-only' : 'text-lg font-extrabold tracking-tight text-ink-primary'}>
        SkillNation<span className="text-ember-from">.</span>
      </span>
    </span>
  );
}
