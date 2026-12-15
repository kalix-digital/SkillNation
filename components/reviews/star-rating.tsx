/**
 * Five-star display (P8-48). Filled width follows the value, so 4.5 shows four full stars and a
 * half star. The value is rounded only for the text alternative; the bars stay proportional.
 */
function StarRow({ className }: { className: string }) {
  return (
    <span className={`flex w-max gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg key={star} viewBox="0 0 24 24" aria-hidden="true" className="h-full w-auto" fill="currentColor">
          <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8L12 3Z" />
        </svg>
      ))}
    </span>
  );
}

export function StarRating({
  value,
  size = 'h-4 w-4',
  label,
}: {
  value: number;
  size?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(5, Number.isFinite(value) ? value : 0));
  return (
    <span
      role="img"
      aria-label={label ?? `${clamped.toFixed(1)} out of 5 stars`}
      className={`relative inline-flex shrink-0 ${size}`}
    >
      <StarRow className="h-full text-white/15" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-full overflow-hidden"
        style={{ width: `${(clamped / 5) * 100}%` }}
      >
        <StarRow className="h-full text-[#FBBF24]" />
      </span>
    </span>
  );
}
