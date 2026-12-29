/**
 * Certificate artwork (P8-47, Product Owner's sample `My_certificate_page.png` and
 * `Certificate_details_page.png`).
 *
 * One SVG string serves both the page preview and the downloaded file, so the card, the detail
 * page and the download always show the same certificate. The three colourways follow the sample:
 * purple, blue and orange, picked from the certificate's own reference so a certificate keeps its
 * colour on every page.
 */

export type CertificateScheme = 'purple' | 'blue' | 'orange';

type Theme = {
  edgeFrom: string;
  edgeTo: string;
  accent: string;
  heading: string;
  course: string;
  corner: string;
};

const THEMES: Record<CertificateScheme, Theme> = {
  purple: {
    edgeFrom: '#4C1D95',
    edgeTo: '#7C3AED',
    accent: '#F59E0B',
    heading: '#1E1B4B',
    course: '#4C1D95',
    corner: '#7C3AED',
  },
  blue: {
    edgeFrom: '#1E3A8A',
    edgeTo: '#3B82F6',
    accent: '#F59E0B',
    heading: '#0F2557',
    course: '#1D4ED8',
    corner: '#2563EB',
  },
  orange: {
    edgeFrom: '#C2410C',
    edgeTo: '#F59E0B',
    accent: '#FB923C',
    heading: '#3B1B0A',
    course: '#C2410C',
    corner: '#F97316',
  },
};

const ORDER: CertificateScheme[] = ['purple', 'blue', 'orange'];

export function certificateScheme(seed: string): CertificateScheme {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return ORDER[hash % ORDER.length] ?? 'purple';
}

export function formatCertificateDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Splits a course title into at most three centred lines of about `perLine` characters. */
function wrapLines(text: string, perLine: number, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= perLine || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1] ?? '';
    kept[maxLines - 1] = `${last.slice(0, Math.max(1, perLine - 1))}…`;
    return kept;
  }
  return lines;
}

export type CertificateSvgInput = {
  reference: string;
  learnerName: string;
  courseTitle: string;
  issuedAt: string;
  revoked?: boolean;
};

export function certificateSvg(input: CertificateSvgInput): string {
  const scheme = certificateScheme(input.reference);
  const theme = THEMES[scheme] ?? THEMES.purple;
  const ref = escapeXml(input.reference);
  const learner = escapeXml(input.learnerName);
  const date = escapeXml(formatCertificateDate(input.issuedAt));
  const titleLines = wrapLines(input.courseTitle, 30, 3);
  const nameSize = input.learnerName.length > 26 ? 23 : 30;
  const gradientId = `cert-edge-${scheme}`;
  const logoId = `cert-logo-${scheme}`;
  const sealId = `cert-seal-${scheme}`;

  const titleText = titleLines
    .map(
      (line, index) =>
        `<text x="300" y="${224 + index * 24}" text-anchor="middle" font-size="20" font-weight="800" fill="${theme.course}">${escapeXml(line)}</text>`,
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400" role="img" aria-label="${escapeXml(`Certificate of Completion for ${input.learnerName} in ${input.courseTitle}`)}" style="display:block;width:100%;height:auto;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif">
  <defs>
    <linearGradient id="${gradientId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.edgeFrom}"/>
      <stop offset="55%" stop-color="${theme.edgeTo}"/>
      <stop offset="100%" stop-color="${theme.accent}"/>
    </linearGradient>
    <linearGradient id="${logoId}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7C3AED"/>
      <stop offset="55%" stop-color="#D9268F"/>
      <stop offset="100%" stop-color="#FF8A1E"/>
    </linearGradient>
    <radialGradient id="${sealId}" cx="35%" cy="30%" r="80%">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="55%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </radialGradient>
    <mask id="cert-mark-${scheme}" maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
      <rect width="40" height="40" fill="#fff"/>
      <path d="M15.5 12.8 L15.5 27.2 L28 20 Z" fill="#000"/>
    </mask>
  </defs>

  <rect x="0" y="0" width="600" height="400" rx="10" fill="url(#${gradientId})"/>
  <rect x="8" y="8" width="584" height="384" rx="5" fill="#FFFDF7"/>
  <rect x="18" y="18" width="564" height="364" rx="3" fill="none" stroke="#D4A017" stroke-opacity="0.55" stroke-width="1.2"/>

  <polygon points="8,8 170,8 8,140" fill="${theme.corner}" fill-opacity="0.16"/>
  <polygon points="8,8 110,8 8,80" fill="${theme.edgeFrom}" fill-opacity="0.35"/>
  <polygon points="592,392 430,392 592,260" fill="${theme.corner}" fill-opacity="0.16"/>
  <polygon points="592,392 490,392 592,320" fill="${theme.edgeFrom}" fill-opacity="0.35"/>
  <polygon points="592,8 520,8 592,66" fill="${theme.accent}" fill-opacity="0.35"/>
  <polygon points="8,392 80,392 8,334" fill="${theme.accent}" fill-opacity="0.35"/>

  <rect x="214" y="30" width="28" height="28" rx="8" fill="url(#${logoId})"/>
  <g transform="translate(214 30) scale(0.7)" fill="#FFFFFF" mask="url(#cert-mark-${scheme})">
    <path d="M19 9.2 C15 6.4 9 5.4 4 6.4 L4 31.2 C9 30.2 15 31.2 19 34 Z"/>
    <path d="M21 9.2 C25 6.4 31 5.4 36 6.4 L36 31.2 C31 30.2 25 31.2 21 34 Z"/>
  </g>
  <text x="312" y="51" text-anchor="middle" font-size="21" font-weight="800"><tspan fill="#0B1230">ednor</tspan><tspan fill="#FF8A1E">i</tspan></text>

  <text x="300" y="99" text-anchor="middle" font-size="27" font-weight="800" fill="${theme.heading}">Certificate of Completion</text>
  <text x="300" y="127" text-anchor="middle" font-size="13" fill="#475569">This is to certify that</text>
  <text x="300" y="164" text-anchor="middle" font-size="${nameSize}" font-weight="800" fill="${theme.heading}">${learner}</text>
  <text x="300" y="192" text-anchor="middle" font-size="13" fill="#475569">has successfully completed the course</text>
  ${titleText}

  <text x="120" y="346" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.heading}">${date}</text>
  <line x1="70" y1="356" x2="170" y2="356" stroke="#94A3B8" stroke-width="1.2"/>
  <text x="120" y="371" text-anchor="middle" font-size="10" fill="#64748B">Issue Date</text>

  <polygon points="284,360 284,388 300,378" fill="#B45309"/>
  <polygon points="316,360 316,388 300,378" fill="#B45309"/>
  <circle cx="300" cy="338" r="28" fill="url(#${sealId})" stroke="#92400E" stroke-width="2"/>
  <circle cx="300" cy="338" r="21" fill="none" stroke="#FFF7D6" stroke-opacity="0.7" stroke-width="1.5"/>
  <path d="M300 326 L304 334 L312 338 L304 342 L300 350 L296 342 L288 338 L296 334 Z" fill="#FFF7D6"/>

  <text x="480" y="346" text-anchor="middle" font-size="21" font-style="italic" font-family="Georgia,'Times New Roman',serif" fill="${theme.heading}">ednori Team</text>
  <line x1="420" y1="356" x2="540" y2="356" stroke="#94A3B8" stroke-width="1.2"/>
  <text x="480" y="371" text-anchor="middle" font-size="10" fill="#64748B">Authorized By</text>

  <text x="300" y="390" text-anchor="middle" font-size="8.5" letter-spacing="1.2" fill="#94A3B8">CERTIFICATE ID: ${ref}</text>
  ${input.revoked ? '<text x="300" y="300" text-anchor="middle" font-size="34" font-weight="800" fill="#DC2626" fill-opacity="0.35" transform="rotate(-12 300 300)">REVOKED</text>' : ''}
</svg>`;
}
