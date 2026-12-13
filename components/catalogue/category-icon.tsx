/**
 * Category artwork for the category index and the course filters.
 *
 * The Product Owner's mock draws one colourful tile per category. The catalogue only stores a slug
 * and an accent colour, so each known slug gets a drawn glyph and one of the surface gradients; an
 * unknown slug still gets the default glyph and a violet tile.
 */
const TILE: Record<string, string> = {
  'ui-ux-design': 'bg-tile-pink',
  design: 'bg-tile-pink',
  'art-design': 'bg-tile-blue',
  'web-development': 'bg-tile-orange',
  programming: 'bg-tile-violet',
  'digital-marketing': 'bg-tile-blue',
  'business-management': 'bg-tile-violet',
  'business-strategy': 'bg-tile-violet',
  'data-science': 'bg-tile-orange',
  'practical-learning': 'bg-tile-violet',
  'product-design': 'bg-tile-yellow',
  'photography-video': 'bg-tile-green',
  'health-fitness': 'bg-tile-blue',
  'language-learning': 'bg-tile-green',
  'personal-development': 'bg-tile-orange',
  'music-audio': 'bg-tile-violet',
};

export function categoryTileClass(slug: string): string {
  return TILE[slug] ?? 'bg-tile-violet';
}

type GlyphName =
  | 'palette'
  | 'code'
  | 'megaphone'
  | 'chart'
  | 'camera'
  | 'database'
  | 'laptop'
  | 'heart'
  | 'brush'
  | 'chat'
  | 'gear'
  | 'music'
  | 'spark'
  | 'cube'
  | 'grid';

const GLYPH: Record<string, GlyphName> = {
  'ui-ux-design': 'palette',
  design: 'palette',
  'art-design': 'brush',
  'web-development': 'code',
  programming: 'laptop',
  'digital-marketing': 'megaphone',
  'business-management': 'chart',
  'business-strategy': 'chart',
  'data-science': 'database',
  'practical-learning': 'spark',
  'product-design': 'cube',
  'photography-video': 'camera',
  'health-fitness': 'heart',
  'language-learning': 'chat',
  'personal-development': 'gear',
  'music-audio': 'music',
};

export function CategoryIcon({ slug, className = 'h-6 w-6' }: { slug: string; className?: string }) {
  const name = GLYPH[slug] ?? 'grid';
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    'aria-hidden': true,
    className,
  } as const;

  switch (name) {
    case 'palette':
      return (
        <svg {...common}>
          <path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1.6-3.2 2 2 0 0 1 1.6-3.2H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z" />
          <circle cx="8.5" cy="10" r="1" fill="currentColor" stroke="none" />
          <circle cx="11" cy="7" r="1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'code':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 8-4 4 4 4m6-8 4 4-4 4" />
        </svg>
      );
    case 'megaphone':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 10v4a2 2 0 0 0 2 2h1l3.5 3.5V6.5L7 10H6a2 2 0 0 0-2 0Z" />
          <path strokeLinecap="round" d="m14 6.5 5-2v15l-5-2" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
        </svg>
      );
    case 'camera':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 8.5h3l1.5-2h7L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z" />
          <circle cx="12" cy="13.5" r="3.2" />
        </svg>
      );
    case 'database':
      return (
        <svg {...common}>
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
        </svg>
      );
    case 'laptop':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="11" rx="1.5" />
          <path strokeLinecap="round" d="M2.5 19h19" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z" />
          <path strokeLinecap="round" d="M7 13h2.5l1.2-2 1.8 4 1.3-2H17" />
        </svg>
      );
    case 'brush':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 4.5 19.5 9 11 17.5H6.5V13Z" />
          <path strokeLinecap="round" d="M4 20c1.5.5 3-.5 3-2 0-1-.9-2-2-2s-2 1-2 2c0 1.6.4 1.6 1 2Z" />
        </svg>
      );
    case 'chat':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z" />
          <path strokeLinecap="round" d="M17.5 9.5H19a1 1 0 0 1 1 1V17a1 1 0 0 1-1 1h-1v2.5l-3-2.5h-3" />
        </svg>
      );
    case 'gear':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="m12 3 1 2.2 2.4-.6 1 2.1 2.2 1-.6 2.4L21 12l-2.2 1 .6 2.4-2.1 1-1 2.2-2.4-.6L12 21l-1-2.2-2.4.6-1-2.1-2.2-1 .6-2.4L3 12l2.2-1-.6-2.4 2.1-1 1-2.2 2.4.6Z" />
        </svg>
      );
    case 'music':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 18V6l10-2v12" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="16.5" cy="16" r="2.5" />
        </svg>
      );
    case 'spark':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 2.5 5.5L20 9l-4 4 1 6-5-2.8L7 19l1-6-4-4 5.5-.5Z" />
        </svg>
      );
    case 'cube':
      return (
        <svg {...common}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z" />
          <path strokeLinecap="round" d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );
  }
}
