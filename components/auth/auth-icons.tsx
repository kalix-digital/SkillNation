/**
 * Line icons for the auth screens (Product Owner mock, 14 December 2026). Drawn in the page, so
 * they take the surface and accent colours and need no image request.
 */

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export type AuthIconName = 'user' | 'mail' | 'lock' | 'eye' | 'eyeOff' | 'arrowLeft' | 'arrowRight' | 'check' | 'play' | 'award' | 'users' | 'rocket';

export function AuthIcon({ name, className = 'h-5 w-5' }: { name: AuthIconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...STROKE}>
      {name === 'user' && (
        <>
          <circle cx="12" cy="8" r="3.6" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </>
      )}
      {name === 'mail' && (
        <>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path d="m4 7.5 8 6 8-6" />
        </>
      )}
      {name === 'lock' && (
        <>
          <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
          <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </>
      )}
      {name === 'eye' && (
        <>
          <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="2.8" />
        </>
      )}
      {name === 'eyeOff' && (
        <>
          <path d="M4 4.5l16 15" />
          <path d="M9.9 6.9A9.7 9.7 0 0 1 12 6.5c6 0 9.5 5.5 9.5 5.5a16 16 0 0 1-3 3.5" />
          <path d="M6.4 8.6A16 16 0 0 0 2.5 12S6 17.5 12 17.5a9.4 9.4 0 0 0 3.6-.7" />
        </>
      )}
      {name === 'arrowLeft' && <path d="M19 12H5m6-6-6 6 6 6" />}
      {name === 'arrowRight' && <path d="M5 12h14m-6-6 6 6-6 6" />}
      {name === 'check' && <path d="m5 12.5 4.5 4.5L19 7" />}
      {name === 'play' && <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />}
      {name === 'award' && (
        <>
          <circle cx="12" cy="9" r="5.5" />
          <path d="m8.8 13.6-1.3 6 4.5-2.4 4.5 2.4-1.3-6" />
        </>
      )}
      {name === 'users' && (
        <>
          <circle cx="9" cy="8.5" r="3" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
        </>
      )}
      {name === 'rocket' && (
        <>
          <path d="M13.5 4.5c3.5 1 6 3.5 6 7-2.5 3-6 5-9.5 5L6 20l-1-3.5 3.5-4c0-3.5 2-7 5-8Z" />
          <circle cx="14.5" cy="9.5" r="1.6" />
        </>
      )}
    </svg>
  );
}
