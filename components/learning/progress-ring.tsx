/**
 * Circular progress badge for a course card (Product Owner's learner dashboard mock, 14 December
 * 2026). The ring is drawn twice: a full track, then an arc whose length is the percent. Colour
 * follows the course state so a card reads without the label.
 */
export function ProgressRing({
  percent,
  tone,
  size = 64,
}: {
  percent: number;
  tone: 'complete' | 'active' | 'idle';
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const stroke = size < 50 ? 4 : 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const colors = {
    complete: { ring: '#34D399', text: '#6EE7B7' },
    active: { ring: '#38C6F4', text: '#7DD3FC' },
    idle: { ring: '#6B7280', text: '#D1D5DB' },
  }[tone];

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full shadow-lg shadow-black/40 ring-2 ring-surface-raised"
      style={{ width: size, height: size }}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="#0A0A0F" stroke="#2C2C38" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.ring}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(circumference * clamped) / 100} ${circumference}`}
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-bold"
        style={{ color: colors.text, fontSize: size < 50 ? 11 : 14 }}
      >
        {clamped}%
      </span>
    </span>
  );
}
