import { fail, ok, type CalcResult } from './result';

/**
 * SN-FS-TOOLS-001 §6.4 row 14: 18 fixed either-or activity statements mapped to six Holland-style
 * types. Each type has three statements, so a type score is 0–3. Ties resolve in fixed type order.
 */
export const CAREER_TYPES = [
  { key: 'realistic', label: 'Realistic', description: 'You like hands-on work with tools, machines, plants and materials.' },
  { key: 'investigative', label: 'Investigative', description: 'You like research, analysis and solving problems with evidence.' },
  { key: 'artistic', label: 'Artistic', description: 'You like creative work such as design, writing, music and visual ideas.' },
  { key: 'social', label: 'Social', description: 'You like teaching, helping, listening and caring for people.' },
  { key: 'enterprising', label: 'Enterprising', description: 'You like leading, persuading and building projects or businesses.' },
  { key: 'conventional', label: 'Conventional', description: 'You like organising records, numbers and clear procedures.' },
] as const;

export type CareerTypeKey = (typeof CAREER_TYPES)[number]['key'];
export type CareerOption = { text: string; type: CareerTypeKey };
export type CareerQuestion = { id: number; a: CareerOption; b: CareerOption };

export const CAREER_QUESTIONS: CareerQuestion[] = [
  { id: 1, a: { text: 'Repair a bike or a machine', type: 'realistic' }, b: { text: 'Test an idea with a science experiment', type: 'investigative' } },
  { id: 2, a: { text: 'Build a wooden shelf', type: 'realistic' }, b: { text: 'Draw a poster or logo', type: 'artistic' } },
  { id: 3, a: { text: 'Grow vegetables on a farm', type: 'realistic' }, b: { text: 'Help a neighbour with a task', type: 'social' } },
  { id: 4, a: { text: 'Study data to find a pattern', type: 'investigative' }, b: { text: 'Pitch a business idea', type: 'enterprising' } },
  { id: 5, a: { text: 'Research a health question', type: 'investigative' }, b: { text: 'Record meeting notes and actions', type: 'conventional' } },
  { id: 6, a: { text: 'Write a short story', type: 'artistic' }, b: { text: 'Lead a small sales team', type: 'enterprising' } },
  { id: 7, a: { text: 'Take photos for a community project', type: 'artistic' }, b: { text: 'Check a budget spreadsheet', type: 'conventional' } },
  { id: 8, a: { text: 'Teach a classmate a topic', type: 'social' }, b: { text: 'Run a stall at a market', type: 'enterprising' } },
  { id: 9, a: { text: 'Counsel a friend who is worried', type: 'social' }, b: { text: 'Organise files and records', type: 'conventional' } },
];

export type CareerResult = {
  scores: Record<CareerTypeKey, number>;
  top: { key: CareerTypeKey; label: string; description: string; score: number }[];
};

export function scoreCareerInterests(
  answers: (0 | 1 | null | undefined)[],
): CalcResult<CareerResult> {
  if (!Array.isArray(answers) || answers.length !== CAREER_QUESTIONS.length) {
    return fail('Answer all 9 either-or choices (18 activities).');
  }
  if (answers.some((answer) => answer !== 0 && answer !== 1)) {
    return fail('Answer all 9 either-or choices (18 activities).');
  }
  const scores: Record<CareerTypeKey, number> = {
    realistic: 0,
    investigative: 0,
    artistic: 0,
    social: 0,
    enterprising: 0,
    conventional: 0,
  };
  CAREER_QUESTIONS.forEach((question, index) => {
    const chosen = answers[index] === 0 ? question.a : question.b;
    scores[chosen.type] += 1;
  });
  const ordered = CAREER_TYPES.map((type, order) => ({
    key: type.key,
    label: type.label,
    description: type.description,
    score: scores[type.key],
    order,
  }))
    .sort((left, right) => right.score - left.score || left.order - right.order)
    .slice(0, 3)
    .map(({ key, label, description, score }) => ({ key, label, description, score }));
  return ok({ scores, top: ordered });
}
