import { roundHalfUp } from './money';
import { fail, ok, type CalcResult } from './result';

/** SN-FS-TOOLS-001 §6.1 rows 1–5: CGPA, GPA, WAEC, JAMB and percentage rules. */
export type CourseInput = { grade: string; units: number };

export const CGPA_GRADE_POINTS: Record<string, number> = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
export const GPA_4_GRADE_POINTS: Record<string, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 };

const WAEC_GRADES: Record<string, number> = {
  A1: 1,
  B2: 2,
  B3: 3,
  C4: 4,
  C5: 5,
  C6: 6,
  D7: 7,
  E8: 8,
  F9: 9,
};

function validUnits(units: number): boolean {
  return typeof units === 'number' && Number.isFinite(units) && units >= 0.5 && units <= 10;
}

function weightedAverage(
  courses: CourseInput[],
  points: Record<string, number>,
  gradeMessage: string,
): CalcResult<{ average: number; totalUnits: number; totalPoints: number }> {
  if (!Array.isArray(courses) || courses.length === 0) return fail('Add at least one course.');
  let totalUnits = 0;
  let totalPoints = 0;
  for (const course of courses) {
    const grade = String(course.grade ?? '').trim().toUpperCase();
    const point = points[grade];
    if (point === undefined) return fail(gradeMessage);
    if (!validUnits(course.units)) return fail('Credit units must be between 0.5 and 10.');
    totalUnits += course.units;
    totalPoints += point * course.units;
  }
  if (totalUnits <= 0) return fail('Total credit units must be more than zero.');
  return ok({ average: roundHalfUp(totalPoints / totalUnits, 2), totalUnits, totalPoints });
}

export function calculateCgpa(courses: CourseInput[]): CalcResult<{ cgpa: number; totalUnits: number }> {
  const result = weightedAverage(courses, CGPA_GRADE_POINTS, 'Grade must be A, B, C, D, E or F.');
  if (!result.ok) return result;
  return ok({ cgpa: result.value.average, totalUnits: result.value.totalUnits });
}

export function calculateGpa(
  scale: number,
  courses: CourseInput[],
): CalcResult<{ gpa: number; totalUnits: number }> {
  if (scale !== 4 && scale !== 5) return fail('Choose the 4.0 or 5.0 scale.');
  const result =
    scale === 5
      ? weightedAverage(courses, CGPA_GRADE_POINTS, 'Grade must be A, B, C, D, E or F on the 5.0 scale.')
      : weightedAverage(courses, GPA_4_GRADE_POINTS, 'Grade must be A, B, C, D or F on the 4.0 scale.');
  if (!result.ok) return result;
  return ok({ gpa: result.value.average, totalUnits: result.value.totalUnits });
}

export function calculateWaec(
  grades: string[],
): CalcResult<{ subjectCount: number; average: number; aggregate: number }> {
  if (!Array.isArray(grades) || grades.length === 0) return fail('Add at least one subject grade.');
  let aggregate = 0;
  for (const raw of grades) {
    const grade = String(raw ?? '').trim().toUpperCase();
    const value = WAEC_GRADES[grade];
    if (value === undefined) return fail('Grade must be A1, B2, B3, C4, C5, C6, D7, E8 or F9.');
    aggregate += value;
  }
  return ok({
    subjectCount: grades.length,
    average: roundHalfUp(aggregate / grades.length, 2),
    aggregate,
  });
}

export function calculateJamb(
  english: number,
  others: number[],
): CalcResult<{ total: number; average: number }> {
  if (!Array.isArray(others) || others.length !== 3) return fail('Enter English and three other subject scores.');
  const scores = [english, ...others];
  if (scores.some((score) => typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100)) {
    return fail('Each score must be between 0 and 100.');
  }
  const total = scores.reduce((sum, score) => sum + score, 0);
  return ok({ total, average: roundHalfUp(total / 4, 1) });
}

function finite(...values: number[]): boolean {
  return values.every((value) => typeof value === 'number' && Number.isFinite(value));
}

/** Mode 1: percentage of a number. Rounded to 4 decimals (SN-FS-TOOLS-001 §6.1 row 5). */
export function percentageOf(percent: number, value: number): CalcResult<number> {
  if (!finite(percent, value)) return fail('Enter valid numbers.');
  return ok(roundHalfUp((percent / 100) * value, 4));
}

/** Mode 2: X as a percentage of Y. Refuses Y = 0. */
export function percentageShare(part: number, whole: number): CalcResult<number> {
  if (!finite(part, whole)) return fail('Enter valid numbers.');
  if (whole === 0) return fail('Cannot divide by zero.');
  return ok(roundHalfUp((part / whole) * 100, 4));
}

/** Mode 3: percentage increase or decrease from one number to another. Refuses a zero start. */
export function percentageChange(from: number, to: number): CalcResult<number> {
  if (!finite(from, to)) return fail('Enter valid numbers.');
  if (from === 0) return fail('Cannot divide by zero.');
  return ok(roundHalfUp(((to - from) / from) * 100, 4));
}
