/**
 * The big single-percent ring for My Progress (Product Owner's sample, 16 December 2026). A
 * purple-to-yellow gradient arc on a track, with the percent in the middle. Unlike
 * ProgressDonut it counts lessons, not courses, so the page can show the one overall figure.
 */
export function OverallProgressRing({ percent, size = 168 }: { percent: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const stroke = size < 120 ? 12 : 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Overall lesson progress ${clamped} percent`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" className="-rotate-90">
        <defs>
          <linearGradient id="overall-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#FACC15" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#2C2C38" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#overall-ring-gradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(circumference * clamped) / 100} ${circumference}`}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold tracking-tight">{clamped}%</span>
        <span className="mt-1 text-[11px] uppercase tracking-wide text-ink-muted">Overall Progress</span>
      </span>
    </div>
  );
}
