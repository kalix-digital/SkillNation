/** Small inline glyph for a Free Tools card and detail header. No external icon package. */
export function toolTileClass(categoryKey: string): string {
  switch (categoryKey) {
    case 'business':
      return 'bg-tile-orange';
    case 'documents':
      return 'bg-tile-violet';
    case 'career':
      return 'bg-tile-pink';
    case 'technology':
      return 'bg-tile-blue';
    case 'practical':
      return 'bg-tile-orange';
    case 'education':
    default:
      return 'bg-tile-violet';
  }
}

export function ToolGlyph({ categoryKey, className = 'h-6 w-6' }: { categoryKey: string; className?: string }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true,
    className,
  } as const;

  if (categoryKey === 'business') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 20V10m5 10V4m5 16v-7m5 7V7" />
      </svg>
    );
  }
  if (categoryKey === 'documents') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6M9 16h6" />
      </svg>
    );
  }
  if (categoryKey === 'career') {
    return (
      <svg {...common}>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18" />
      </svg>
    );
  }
  if (categoryKey === 'technology') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m8 8-4 4 4 4M16 8l4 4-4 4M13 5l-2 14" />
      </svg>
    );
  }
  if (categoryKey === 'practical') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m14 6 4 4M4 20l5.5-1.5L19 9a2.8 2.8 0 0 0-4-4L5.5 14.5 4 20Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
      <path strokeLinecap="round" d="M4 5.5v15M9 8h6M9 12h4" />
    </svg>
  );
}
