import type { IconName } from './faq-content';

/**
 * The help artwork (Product Owner mock, 14 December 2026). Line icons drawn in the page, so they
 * take the surface and accent colours and need no image request.
 */

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function HelpIcon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...STROKE}>
      {name === 'general' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9.3a2.5 2.5 0 1 1 3.9 2.1c-.9.6-1.5 1.2-1.5 2.2" />
          <path d="M12 16.8h.01" />
        </>
      )}
      {name === 'courses' && (
        <>
          <rect x="3" y="4.5" width="18" height="13" rx="2.5" />
          <path d="m10.5 9 4.5 2.5-4.5 2.5Z" />
          <path d="M8 21h8" />
        </>
      )}
      {name === 'payments' && (
        <>
          <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
          <path d="M2.5 10h19" />
          <path d="M6 15h4" />
        </>
      )}
      {name === 'account' && (
        <>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </>
      )}
      {name === 'award' && (
        <>
          <circle cx="12" cy="9" r="5.5" />
          <path d="m8.8 13.6-1.3 6 4.5-2.4 4.5 2.4-1.3-6" />
        </>
      )}
      {name === 'teach' && (
        <>
          <path d="M3 9.5 12 5l9 4.5-9 4.5Z" />
          <path d="M7 11.6V16c0 1.7 2.2 3 5 3s5-1.3 5-3v-4.4" />
          <path d="M21 9.5V15" />
        </>
      )}
      {name === 'technical' && (
        <>
          <path d="M14.5 6.5a3.5 3.5 0 0 0 4.6 4.6l-8 8a2.9 2.9 0 0 1-4.1-4.1Z" />
          <path d="m5.5 18.5.01 0" />
        </>
      )}
      {name === 'others' && (
        <>
          <circle cx="6" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="18" cy="12" r="1.6" />
        </>
      )}
    </svg>
  );
}

export function SearchIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...STROKE}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

export function ChevronIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...STROKE}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...STROKE} strokeWidth={2.2}>
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

export function MailIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...STROKE}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}
