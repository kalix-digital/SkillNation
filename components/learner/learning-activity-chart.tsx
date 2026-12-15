'use client';

import { useMemo, useState } from 'react';

export type ActivityPoint = { day: string; completedLessons: number };

const RANGES = [
  { id: '7d', label: '7D', days: 7 },
  { id: '30d', label: '30D', days: 30 },
  { id: '90d', label: '90D', days: 90 },
  { id: '1y', label: '1Y', days: 365 },
] as const;

type RangeId = (typeof RANGES)[number]['id'];

function dayLabel(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * The Learning Activity chart from the My Progress sample (16 December 2026). The server sends
 * one point per day for the longest range; the 7D / 30D / 90D / 1Y buttons narrow it in the
 * browser. The line plots lessons finished per day, so an empty window draws flat at zero and
 * says so in words — it never invents a curve. The badge at the end names the best day in the
 * window, which is a real figure from the same points.
 */
export function LearningActivityChart({ points }: { points: ActivityPoint[] }) {
  const [range, setRange] = useState<RangeId>('30d');

  const sliced = useMemo(() => {
    const days = RANGES.find((item) => item.id === range)?.days ?? 30;
    return points.slice(-days);
  }, [points, range]);

  const stats = useMemo(() => {
    const max = sliced.reduce((top, point) => Math.max(top, point.completedLessons), 0);
    const bestDay = sliced.find((point) => point.completedLessons === max) ?? null;
    const total = sliced.reduce((sum, point) => sum + point.completedLessons, 0);
    return { max, bestDay, total };
  }, [sliced]);

  const W = 640;
  const H = 200;
  const padL = 34;
  const padR = 44;
  const padT = 14;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const yMax = Math.max(1, stats.max);
  const lastIndex = Math.max(1, sliced.length - 1);

  const x = (index: number) => padL + (index / lastIndex) * innerW;
  const y = (value: number) => padT + innerH - (value / yMax) * innerH;

  const line = sliced.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(point.completedLessons).toFixed(1)}`).join(' ');
  const area = `${line} L${x(lastIndex).toFixed(1)},${(padT + innerH).toFixed(1)} L${x(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;
  const last = sliced[sliced.length - 1] ?? null;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => ({
    value: Math.round(yMax * fraction),
    y: padT + innerH - fraction * innerH,
  }));
  const xTicks = sliced.length === 0
    ? []
    : [0, Math.floor(lastIndex / 3), Math.floor((2 * lastIndex) / 3), lastIndex]
        .map((index) => sliced[index])
        .filter((point): point is ActivityPoint => Boolean(point));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 text-violet-accent" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16.5 9 10l3.5 3L17 8l3 3.5M4 20h16M4 4v16" />
          </svg>
          Learning Activity
        </h2>
        <div className="flex gap-1.5" role="group" aria-label="Activity range">
          {RANGES.map((item) => {
            const selected = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setRange(item.id)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  selected
                    ? 'bg-[linear-gradient(120deg,#38BDF8_0%,#6D28D9_100%)] text-white'
                    : 'border border-surface-line text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-2 text-[11px] text-ink-muted">Lessons finished per day</p>

      {sliced.length === 0 || stats.total === 0 ? (
        <div className="mt-4 flex h-[200px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-surface-line text-center">
          <p className="text-sm font-semibold">No finished lessons in this range yet</p>
          <p className="max-w-[260px] text-xs leading-relaxed text-ink-secondary">
            Finish a lesson and it appears here on the day you complete it.
          </p>
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mt-3 w-full"
          role="img"
          aria-label={`Lessons finished per day. Best day ${stats.max} on ${stats.bestDay ? dayLabel(stats.bestDay.day) : ''}.`}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((tick) => (
            <g key={tick.value}>
              <line x1={padL} x2={W - padR} y1={tick.y} y2={tick.y} stroke="#2C2C38" strokeWidth="1" />
              <text x={padL - 8} y={tick.y + 4} textAnchor="end" fontSize="11" fill="#8A8A9E">
                {tick.value}
              </text>
            </g>
          ))}
          <path d={area} fill="url(#activity-fill)" />
          <path d={line} fill="none" stroke="#A855F7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {sliced.map((point, index) =>
            point.completedLessons > 0 ? (
              <circle key={point.day} cx={x(index)} cy={y(point.completedLessons)} r="3.5" fill="#A855F7" stroke="#121324" strokeWidth="1.5" />
            ) : null,
          )}
          {last && (
            <g>
              <circle cx={x(lastIndex)} cy={y(last.completedLessons)} r="4.5" fill="#A855F7" stroke="#121324" strokeWidth="1.5" />
              <rect x={W - padR + 6} y={y(last.completedLessons) - 11} width="34" height="20" rx="6" fill="#6D28D9" />
              <text x={W - padR + 23} y={y(last.completedLessons) + 3} textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">
                {last.completedLessons}
              </text>
            </g>
          )}
          {xTicks.map((point) => (
            <text
              key={point.day}
              x={x(sliced.indexOf(point))}
              y={H - 6}
              textAnchor="middle"
              fontSize="11"
              fill="#8A8A9E"
            >
              {dayLabel(point.day)}
            </text>
          ))}
        </svg>
      )}

      <p className="mt-2 text-[11px] text-ink-muted" aria-live="polite">
        {stats.total === 0
          ? 'Nothing finished in this range yet.'
          : `${stats.total} ${stats.total === 1 ? 'lesson' : 'lessons'} finished · best day ${stats.max} on ${stats.bestDay ? dayLabel(stats.bestDay.day) : ''}`}
      </p>
    </div>
  );
}
