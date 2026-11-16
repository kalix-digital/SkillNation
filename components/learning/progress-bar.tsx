export function ProgressBar({
  completedLessons,
  totalLessons,
  percent,
}: {
  completedLessons: number;
  totalLessons: number;
  percent: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-ink-secondary">
        <span>
          {completedLessons} of {totalLessons} lessons
        </span>
        <span>{percent}%</span>
      </div>
      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-line"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Course progress"
      >
        <div className="h-full rounded-full bg-ember-from" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
