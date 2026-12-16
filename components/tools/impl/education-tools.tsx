'use client';

import { useState } from 'react';
import { ToolResultCard } from '@/components/tools/tool-result-card';
import { FormActions, ResultRow, ToolError, ToolField, parseNumber, toolInputClass } from '@/components/tools/tool-ui';
import {
  calculateCgpa,
  calculateGpa,
  calculateJamb,
  calculateWaec,
  percentageChange,
  percentageOf,
  percentageShare,
} from '@/modules/tools/calculations/education';
import { formatPercent, roundHalfUp } from '@/modules/tools/calculations/money';

const FIVE_GRADES = ['A', 'B', 'C', 'D', 'E', 'F'];
const FOUR_GRADES = ['A', 'B', 'C', 'D', 'F'];
const WAEC_GRADES = ['A1', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'E8', 'F9'];
const COURSE_GRADE_OPTIONS = FIVE_GRADES;

type CourseRow = { grade: string; units: string };

export function CgpaCalculator() {
  const empty = (): CourseRow[][] => [[{ grade: 'A', units: '3' }]];
  const [semesters, setSemesters] = useState<CourseRow[][]>(empty);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ cgpa: number; totalUnits: number } | null>(null);

  function update(semester: number, course: number, field: keyof CourseRow, value: string) {
    setSemesters((rows) =>
      rows.map((list, si) =>
        si !== semester
          ? list
          : list.map((row, ci) => (ci === course ? { ...row, [field]: value } : row)),
      ),
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const courses = semesters.flatMap((list) =>
      list.map((row) => ({ grade: row.grade, units: parseNumber(row.units) })),
    );
    const outcome = calculateCgpa(courses);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult({ cgpa: outcome.value.cgpa, totalUnits: outcome.value.totalUnits });
  }

  function reset() {
    setSemesters(empty());
    setError(null);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        {semesters.map((list, semester) => (
          <fieldset key={semester} className="rounded-2xl border border-white/10 p-4">
            <legend className="px-1 text-sm font-bold text-ink-primary">
              Semester {semester + 1}
            </legend>
            <div className="space-y-3">
              {list.map((row, course) => (
                <div key={course} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
                  <ToolField label="Grade">
                    <select
                      value={row.grade}
                      onChange={(event) => update(semester, course, 'grade', event.target.value)}
                      className={toolInputClass}
                    >
                      {COURSE_GRADE_OPTIONS.map((grade) => (
                        <option key={grade} value={grade}>
                          {grade}
                        </option>
                      ))}
                    </select>
                  </ToolField>
                  <ToolField label="Credit units">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.5"
                      max="10"
                      step="0.5"
                      value={row.units}
                      onChange={(event) => update(semester, course, 'units', event.target.value)}
                      className={toolInputClass}
                    />
                  </ToolField>
                  <button
                    type="button"
                    onClick={() =>
                      setSemesters((rows) =>
                        rows.map((item, si) =>
                          si !== semester || item.length <= 1
                            ? item
                            : item.filter((_, ci) => ci !== course),
                        ),
                      )
                    }
                    className="mb-1 rounded-full border border-surface-line px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  setSemesters((rows) =>
                    rows.map((item, si) =>
                      si === semester ? [...item, { grade: 'A', units: '3' }] : item,
                    ),
                  )
                }
                className="text-xs font-semibold text-violet-accent hover:underline"
              >
                + Add course
              </button>
              {semesters.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSemesters((rows) => rows.filter((_, si) => si !== semester))}
                  className="text-xs font-semibold text-ink-muted hover:text-ink-primary"
                >
                  Remove semester
                </button>
              )}
            </div>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() => setSemesters((rows) => [...rows, [{ grade: 'A', units: '3' }]])}
          className="btn-ghost !px-4 !py-2 text-xs"
        >
          + Add another semester
        </button>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="Your CGPA"
          copyText={`CGPA: ${result.cgpa.toFixed(2)} (total credit units: ${result.totalUnits})`}
        >
          <ResultRow label="CGPA (5.0 scale)" value={result.cgpa.toFixed(2)} />
          <ResultRow label="Total credit units" value={result.totalUnits} />
          <p className="mt-3 text-xs text-ink-muted">
            Grade points: A=5, B=4, C=3, D=2, E=1, F=0. Rounded to 2 decimals.
          </p>
        </ToolResultCard>
      )}
    </div>
  );
}

export function GpaCalculator() {
  const [scale, setScale] = useState<'5' | '4'>('5');
  const [courses, setCourses] = useState<CourseRow[]>([{ grade: 'A', units: '3' }]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ gpa: number; totalUnits: number } | null>(null);
  const gradeOptions = scale === '5' ? FIVE_GRADES : FOUR_GRADES;

  function changeScale(next: '5' | '4') {
    setScale(next);
    setCourses((rows) =>
      rows.map((row) => ({
        grade: (next === '5' ? FIVE_GRADES : FOUR_GRADES).includes(row.grade) ? row.grade : 'A',
        units: row.units,
      })),
    );
    setResult(null);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateGpa(
      Number(scale),
      courses.map((row) => ({ grade: row.grade, units: parseNumber(row.units) })),
    );
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult({ gpa: outcome.value.gpa, totalUnits: outcome.value.totalUnits });
  }

  function reset() {
    setScale('5');
    setCourses([{ grade: 'A', units: '3' }]);
    setError(null);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Grade scale">
          <select
            value={scale}
            onChange={(event) => changeScale(event.target.value as '5' | '4')}
            className={toolInputClass}
          >
            <option value="5">5.0 scale (A=5 … F=0)</option>
            <option value="4">4.0 scale (A=4 … F=0)</option>
          </select>
        </ToolField>
        <div className="space-y-3">
          {courses.map((row, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <ToolField label="Grade">
                <select
                  value={row.grade}
                  onChange={(event) =>
                    setCourses((rows) =>
                      rows.map((item, i) =>
                        i === index ? { ...item, grade: event.target.value } : item,
                      ),
                    )
                  }
                  className={toolInputClass}
                >
                  {gradeOptions.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </select>
              </ToolField>
              <ToolField label="Credit units">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={row.units}
                  onChange={(event) =>
                    setCourses((rows) =>
                      rows.map((item, i) =>
                        i === index ? { ...item, units: event.target.value } : item,
                      ),
                    )
                  }
                  className={toolInputClass}
                />
              </ToolField>
              <button
                type="button"
                onClick={() =>
                  setCourses((rows) => (rows.length <= 1 ? rows : rows.filter((_, i) => i !== index)))
                }
                className="mb-1 rounded-full border border-surface-line px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCourses((rows) => [...rows, { grade: 'A', units: '3' }])}
          className="text-xs font-semibold text-violet-accent hover:underline"
        >
          + Add course
        </button>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="Your GPA"
          copyText={`GPA (${scale}.0 scale): ${result.gpa.toFixed(2)} (total credit units: ${result.totalUnits})`}
        >
          <ResultRow label={`GPA (${scale}.0 scale)`} value={result.gpa.toFixed(2)} />
          <ResultRow label="Total credit units" value={result.totalUnits} />
        </ToolResultCard>
      )}
    </div>
  );
}

export function WaecGradeCalculator() {
  const [grades, setGrades] = useState<string[]>(['A1']);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ subjectCount: number; average: number; aggregate: number } | null>(
    null,
  );

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateWaec(grades);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-3">
          {grades.map((grade, index) => (
            <div key={index} className="grid grid-cols-[1fr_auto] items-end gap-3">
              <ToolField label={`Subject ${index + 1}`}>
                <select
                  value={grade}
                  onChange={(event) =>
                    setGrades((rows) => rows.map((item, i) => (i === index ? event.target.value : item)))
                  }
                  className={toolInputClass}
                >
                  {WAEC_GRADES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </ToolField>
              <button
                type="button"
                onClick={() =>
                  setGrades((rows) => (rows.length <= 1 ? rows : rows.filter((_, i) => i !== index)))
                }
                className="mb-1 rounded-full border border-surface-line px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setGrades((rows) => [...rows, 'A1'])}
          className="text-xs font-semibold text-violet-accent hover:underline"
        >
          + Add subject
        </button>
        <ToolError message={error} />
        <FormActions onReset={() => { setGrades(['A1']); setError(null); setResult(null); }} />
      </form>

      {result && (
        <ToolResultCard
          title="WAEC result"
          planningNote
          copyText={`Subjects: ${result.subjectCount}, Aggregate: ${result.aggregate}, Average: ${result.average.toFixed(2)}`}
        >
          <ResultRow label="Subjects entered" value={result.subjectCount} />
          <ResultRow label="Aggregate" value={result.aggregate} />
          <ResultRow label="Average grade" value={result.average.toFixed(2)} />
          <p className="mt-3 text-xs text-ink-muted">
            A1=1, B2=2, B3=3, C4=4, C5=5, C6=6, D7=7, E8=8, F9=9.
          </p>
        </ToolResultCard>
      )}
    </div>
  );
}

export function JambScoreCalculator() {
  const [english, setEnglish] = useState('');
  const [other1, setOther1] = useState('');
  const [other2, setOther2] = useState('');
  const [other3, setOther3] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ total: number; average: number } | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = calculateJamb(parseNumber(english), [
      parseNumber(other1),
      parseNumber(other2),
      parseNumber(other3),
    ]);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setEnglish('');
    setOther1('');
    setOther2('');
    setOther3('');
    setError(null);
    setResult(null);
  };

  const scoreField = (label: string, value: string, set: (value: string) => void) => (
    <ToolField label={label}>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        max="100"
        step="1"
        value={value}
        onChange={(event) => set(event.target.value)}
        placeholder="0–100"
        className={toolInputClass}
      />
    </ToolField>
  );

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          {scoreField('English score', english, setEnglish)}
          {scoreField('Subject 2 score', other1, setOther1)}
          {scoreField('Subject 3 score', other2, setOther2)}
          {scoreField('Subject 4 score', other3, setOther3)}
        </div>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result && (
        <ToolResultCard
          title="JAMB score"
          copyText={`JAMB total: ${result.total} / 400, average: ${result.average.toFixed(1)}`}
        >
          <ResultRow label="Total" value={`${result.total} / 400`} />
          <ResultRow label="Average" value={result.average.toFixed(1)} />
        </ToolResultCard>
      )}
    </div>
  );
}

export function PercentageCalculator() {
  const [mode, setMode] = useState<'of' | 'share' | 'change'>('of');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<number | null>(null);

  const labels: Record<typeof mode, [string, string]> = {
    of: ['Percentage (%)', 'Number'],
    share: ['X (part)', 'Y (whole)'],
    change: ['From', 'To'],
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const a = parseNumber(first);
    const b = parseNumber(second);
    const outcome =
      mode === 'of'
        ? percentageOf(a, b)
        : mode === 'share'
          ? percentageShare(a, b)
          : percentageChange(a, b);
    if (!outcome.ok) {
      setError(outcome.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  const reset = () => {
    setMode('of');
    setFirst('');
    setSecond('');
    setError(null);
    setResult(null);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        <ToolField label="Mode">
          <select
            value={mode}
            onChange={(event) => {
              setMode(event.target.value as typeof mode);
              setResult(null);
              setError(null);
            }}
            className={toolInputClass}
          >
            <option value="of">Percentage of a number</option>
            <option value="share">X as a percentage of Y</option>
            <option value="change">Percentage increase or decrease</option>
          </select>
        </ToolField>
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <ToolField label={labels[mode][0]}>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              value={first}
              onChange={(event) => setFirst(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
          <ToolField label={labels[mode][1]}>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              value={second}
              onChange={(event) => setSecond(event.target.value)}
              className={toolInputClass}
            />
          </ToolField>
        </div>
        <ToolError message={error} />
        <FormActions onReset={reset} />
      </form>

      {result !== null && (
        <ToolResultCard title="Result" copyText={`${roundHalfUp(result, 4).toFixed(4)}`}>
          <ResultRow
            label={mode === 'of' ? 'Result' : 'Percentage'}
            value={mode === 'of' ? roundHalfUp(result, 4).toFixed(4) : formatPercent(result, 4)}
          />
        </ToolResultCard>
      )}
    </div>
  );
}
