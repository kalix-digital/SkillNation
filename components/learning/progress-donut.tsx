/**
 * Three-part donut for "My learning progress" (learner dashboard mock, 14 December 2026). It shows
 * the count of courses in each state and the overall lesson percentage in the middle. The segments
 * are drawn as stroke arcs on one circle; with all zeros the track is shown alone.
 */
export function ProgressDonut({
  completed,
  inProgress,
  notStarted,
  percent,
  size = 148,
  showPercent = true,
}: {
  completed: number;
  inProgress: number;
  notStarted: number;
  percent: number;
  size?: number;
  showPercent?: boolean;
}) {
  const total = completed + inProgress + notStarted;
  const stroke = size < 120 ? 11 : 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const parts = [
    { value: completed, color: '#34D399' },
    { value: inProgress, color: '#38C6F4' },
    { value: notStarted, color: '#6B7280' },
  ];

  let offset = 0;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#2C2C38" strokeWidth={stroke} />
        {total > 0 &&
          parts.map((part) => {
            if (part.value === 0) return null;
            const length = (part.value / total) * circumference;
            const arc = (
              <circle
                key={part.color}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={part.color}
                strokeWidth={stroke}
                strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += length;
            return arc;
          })}
      </svg>
      {showPercent && (
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold tracking-tight">{percent}%</span>
          <span className="text-[11px] uppercase tracking-wide text-ink-muted">of lessons</span>
        </span>
      )}
    </div>
  );
}
