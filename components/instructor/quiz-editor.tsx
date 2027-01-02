'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type {
  QuizAttemptSummary,
  QuizAuthoring,
  QuizLink,
  QuizQuestion,
  QuizQuestionType,
  QuizScope,
  QuizStatus,
} from '@/modules/quiz';
import { QuizLinkManager } from './quiz-link-manager';

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';
const CARD = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const BTN =
  'inline-flex items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const GHOST =
  'inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-surface-overlay disabled:opacity-50';

type OptionDraft = { id: string; text: string; correct: boolean };

type QuestionDraft = {
  questionId: string | null;
  prompt: string;
  type: QuizQuestionType;
  points: number;
  explanation: string;
  options: OptionDraft[];
  shortAnswers: string;
  tfCorrect: boolean;
};

function draftFromQuestion(question: QuizQuestion): QuestionDraft {
  if (question.type === 'short_answer') {
    return {
      questionId: question.id,
      prompt: question.prompt,
      type: question.type,
      points: question.points,
      explanation: question.explanation ?? '',
      options: [],
      shortAnswers: question.correctOptionIds.join('\n'),
      tfCorrect: true,
    };
  }
  if (question.type === 'true_false') {
    return {
      questionId: question.id,
      prompt: question.prompt,
      type: question.type,
      points: question.points,
      explanation: question.explanation ?? '',
      options: [],
      shortAnswers: '',
      tfCorrect: question.correctOptionIds.includes('true'),
    };
  }
  return {
    questionId: question.id,
    prompt: question.prompt,
    type: question.type,
    points: question.points,
    explanation: question.explanation ?? '',
    options: question.options.map((option) => ({
      id: option.id,
      text: option.text,
      correct: question.correctOptionIds.includes(option.id),
    })),
    shortAnswers: '',
    tfCorrect: true,
  };
}

function blankDraft(): QuestionDraft {
  return {
    questionId: null,
    prompt: '',
    type: 'single_choice',
    points: 1,
    explanation: '',
    options: [
      { id: 'o1', text: '', correct: true },
      { id: 'o2', text: '', correct: false },
    ],
    shortAnswers: '',
    tfCorrect: true,
  };
}

function nextOptionId(options: OptionDraft[]): string {
  let n = 1;
  while (options.some((option) => option.id === `o${n}`)) n += 1;
  return `o${n}`;
}

export function QuizEditor({
  courseId,
  quiz,
  attempts,
  scope = 'course',
  links = [],
}: {
  courseId: string | null;
  quiz: QuizAuthoring | null;
  attempts: QuizAttemptSummary[];
  scope?: QuizScope;
  links?: QuizLink[];
}) {
  const router = useRouter();
  const standalone = scope === 'standalone' || quiz?.scope === 'standalone';
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quiz settings
  const [title, setTitle] = useState(quiz?.title ?? (standalone ? 'Stand-alone quiz' : 'Course quiz'));
  const [passPercent, setPassPercent] = useState(String(quiz?.passPercent ?? 70));
  const [attemptLimit, setAttemptLimit] = useState(quiz?.attemptLimit != null ? String(quiz.attemptLimit) : '');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(
    quiz?.timeLimitMinutes != null ? String(quiz.timeLimitMinutes) : '',
  );
  const [randomizeQuestions, setRandomizeQuestions] = useState(quiz?.randomizeQuestions ?? false);
  const [randomizeOptions, setRandomizeOptions] = useState(quiz?.randomizeOptions ?? false);
  const [proctoringEnabled, setProctoringEnabled] = useState(quiz?.proctoringEnabled ?? false);
  const [status, setStatus] = useState<QuizStatus>(quiz?.status ?? 'draft');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [draft, setDraft] = useState<QuestionDraft | null>(null);
  const questions = quiz?.questions ?? [];
  const totalPoints = useMemo(
    () => questions.reduce((sum, question) => sum + question.points, 0),
    [questions],
  );

  async function send(url: string, method: string, body: unknown): Promise<Record<string, unknown> | null> {
    setError(null);
    setMessage(null);
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let payload: Record<string, unknown> = {};
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      payload = {};
    }
    if (!response.ok) {
      const failure = payload.error as { message?: string } | undefined;
      setError(failure?.message ?? 'The request could not be completed.');
      return null;
    }
    return payload;
  }

  async function saveSettings(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    const payload = await send('/api/v1/quizzes', 'POST', {
      quizId: quiz?.id ?? null,
      courseId: standalone ? null : courseId,
      scope: standalone ? 'standalone' : 'course',
      title,
      passPercent: Number(passPercent),
      attemptLimit: attemptLimit.trim() === '' ? null : Number(attemptLimit),
      timeLimitMinutes: timeLimitMinutes.trim() === '' ? null : Number(timeLimitMinutes),
      randomizeQuestions,
      randomizeOptions,
      proctoringEnabled,
      status,
    });
    setBusy(false);
    if (payload) {
      const createdId = (payload.data as { id?: string } | undefined)?.id;
      if (!quiz && standalone && createdId) {
        router.push(`/instructor/quizzes/${createdId}`);
        return;
      }
      setMessage(quiz ? 'Quiz settings saved.' : 'Quiz created. You can add questions now.');
      router.refresh();
    }
  }

  async function saveDraft(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!quiz || !draft) return;
    setBusy(true);

    let options: { id: string; text: string }[] = [];
    let correctOptionIds: string[] = [];
    if (draft.type === 'single_choice' || draft.type === 'multiple_choice') {
      options = draft.options.map((option) => ({ id: option.id, text: option.text }));
      correctOptionIds = draft.options.filter((option) => option.correct).map((option) => option.id);
    } else if (draft.type === 'short_answer') {
      correctOptionIds = draft.shortAnswers
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    } else {
      correctOptionIds = [draft.tfCorrect ? 'true' : 'false'];
    }

    const body = {
      prompt: draft.prompt,
      type: draft.type,
      points: Number(draft.points),
      explanation: draft.explanation || null,
      options,
      correctOptionIds,
    };
    const url = draft.questionId
      ? `/api/v1/quizzes/${quiz.id}/questions/${draft.questionId}`
      : `/api/v1/quizzes/${quiz.id}/questions`;
    const payload = await send(url, draft.questionId ? 'PATCH' : 'POST', body);
    setBusy(false);
    if (payload) {
      setDraft(null);
      setMessage(draft.questionId ? 'Question updated.' : 'Question added.');
      router.refresh();
    }
  }

  async function removeQuestion(questionId: string): Promise<void> {
    if (!quiz) return;
    setBusy(true);
    const payload = await send(`/api/v1/quizzes/${quiz.id}/questions/${questionId}`, 'DELETE', {});
    setBusy(false);
    if (payload) {
      setMessage('Question deleted.');
      router.refresh();
    }
  }

  function exportHref(format: 'docx' | 'xlsx' | 'pdf'): string {
    if (!quiz) return '#';
    const params = new URLSearchParams({ format });
    if (fromDate) params.set('from', new Date(`${fromDate}T00:00:00`).toISOString());
    if (toDate) params.set('to', new Date(`${toDate}T23:59:59.999`).toISOString());
    return `/api/v1/quizzes/${quiz.id}/export?${params.toString()}`;
  }

  async function removeQuiz(): Promise<void> {
    if (!quiz) return;
    const label = quiz.title;
    if (!window.confirm(`Delete the quiz "${label}" and all its questions? This cannot be undone.`)) return;
    setBusy(true);
    const payload = await send(`/api/v1/quizzes/${quiz.id}`, 'DELETE', {});
    setBusy(false);
    if (payload) {
      if (standalone || !courseId) window.location.assign('/instructor/quizzes');
      else window.location.assign(`/instructor/courses/${courseId}/quiz`);
    }
  }

  function updateDraft(patch: Partial<QuestionDraft>): void {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function updateOption(index: number, patch: Partial<OptionDraft>): void {
    setDraft((current) => {
      if (!current) return current;
      const options = current.options.map((option, i) => (i === index ? { ...option, ...patch } : option));
      return { ...current, options };
    });
  }

  function markCorrect(index: number, single: boolean): void {
    setDraft((current) => {
      if (!current) return current;
      const options = current.options.map((option, i) => {
        if (single) return { ...option, correct: i === index };
        if (i === index) return { ...option, correct: !option.correct };
        return option;
      });
      return { ...current, options };
    });
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-6">
        {message && (
          <p className="rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-3 text-sm text-[#6EE7B7]">
            {message}
          </p>
        )}
        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </p>
        )}

        <form onSubmit={saveSettings} className={CARD}>
          <h2 className="text-base font-semibold text-ink-primary">Quiz settings</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={LABEL}>Title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                minLength={2}
                maxLength={120}
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>Pass mark (%)</span>
              <input
                type="number"
                min={1}
                max={100}
                value={passPercent}
                onChange={(event) => setPassPercent(event.target.value)}
                required
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>Status</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as QuizStatus)}
                className={FIELD}
              >
                <option value="draft">Draft (hidden from students)</option>
                <option value="published">Published (students can take it)</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label>
              <span className={LABEL}>Attempt limit (optional)</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={attemptLimit}
                onChange={(event) => setAttemptLimit(event.target.value)}
                placeholder="Unlimited"
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>Time limit in minutes (optional)</span>
              <input
                type="number"
                min={1}
                max={600}
                value={timeLimitMinutes}
                onChange={(event) => setTimeLimitMinutes(event.target.value)}
                placeholder="No time limit"
                className={FIELD}
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={randomizeQuestions}
                onChange={(event) => setRandomizeQuestions(event.target.checked)}
              />
              <span className="text-sm text-ink-secondary">Shuffle question order</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={randomizeOptions}
                onChange={(event) => setRandomizeOptions(event.target.checked)}
              />
              <span className="text-sm text-ink-secondary">Shuffle options</span>
            </label>
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={proctoringEnabled}
                onChange={(event) => setProctoringEnabled(event.target.checked)}
              />
              <span className="text-sm text-ink-secondary">
                Proctoring (consent and basic checks on the web; face photos in the mobile app)
              </span>
            </label>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className={BTN}>
              {quiz ? 'Save settings' : 'Create quiz'}
            </button>
            {quiz && (
              <span className="text-xs text-ink-muted">
                {questions.length} questions · {totalPoints} points
              </span>
            )}
          </div>
        </form>

        {quiz && (
          <section className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-ink-primary">Questions</h2>
              <button type="button" onClick={() => setDraft(blankDraft())} className={GHOST} disabled={busy}>
                + Add question
              </button>
            </div>

            {draft && (
              <form onSubmit={saveDraft} className="mt-4 rounded-xl border border-white/10 bg-surface-base/60 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {draft.questionId ? 'Edit question' : 'New question'}
                </p>
                <label className="mt-3 block">
                  <span className={LABEL}>Question</span>
                  <textarea
                    value={draft.prompt}
                    onChange={(event) => updateDraft({ prompt: event.target.value })}
                    required
                    minLength={2}
                    maxLength={1000}
                    rows={3}
                    className={FIELD}
                  />
                </label>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <label>
                    <span className={LABEL}>Type</span>
                    <select
                      value={draft.type}
                      onChange={(event) => {
                        const type = event.target.value as QuizQuestionType;
                        updateDraft({
                          type,
                          options:
                            type === 'single_choice' || type === 'multiple_choice'
                              ? draft.options.length >= 2
                                ? draft.options
                                : blankDraft().options
                              : [],
                        });
                      }}
                      className={FIELD}
                    >
                      <option value="single_choice">Single choice</option>
                      <option value="multiple_choice">Multiple choice</option>
                      <option value="true_false">True / false</option>
                      <option value="short_answer">Short answer</option>
                    </select>
                  </label>
                  <label>
                    <span className={LABEL}>Points</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draft.points}
                      onChange={(event) => updateDraft({ points: Number(event.target.value) })}
                      className={FIELD}
                    />
                  </label>
                </div>

                {(draft.type === 'single_choice' || draft.type === 'multiple_choice') && (
                  <div className="mt-3 space-y-2">
                    <p className={LABEL}>
                      Options (mark the correct one{draft.type === 'multiple_choice' ? 's' : ''})
                    </p>
                    {draft.options.map((option, index) => (
                      <div key={option.id} className="flex items-center gap-2">
                        <input
                          type={draft.type === 'single_choice' ? 'radio' : 'checkbox'}
                          name="quiz-correct-option"
                          checked={option.correct}
                          onChange={() => markCorrect(index, draft.type === 'single_choice')}
                          aria-label={`Mark option ${index + 1} correct`}
                        />
                        <input
                          value={option.text}
                          onChange={(event) => updateOption(index, { text: event.target.value })}
                          placeholder={`Option ${index + 1}`}
                          required
                          className={FIELD}
                        />
                        {draft.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft({ options: draft.options.filter((_, i) => i !== index) })
                            }
                            className="text-xs text-ink-muted underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {draft.options.length < 10 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft({
                            options: [...draft.options, { id: nextOptionId(draft.options), text: '', correct: false }],
                          })
                        }
                        className={GHOST}
                      >
                        + Add option
                      </button>
                    )}
                  </div>
                )}

                {draft.type === 'true_false' && (
                  <label className="mt-3 block">
                    <span className={LABEL}>Correct answer</span>
                    <select
                      value={draft.tfCorrect ? 'true' : 'false'}
                      onChange={(event) => updateDraft({ tfCorrect: event.target.value === 'true' })}
                      className={FIELD}
                    >
                      <option value="true">True</option>
                      <option value="false">False</option>
                    </select>
                  </label>
                )}

                {draft.type === 'short_answer' && (
                  <label className="mt-3 block">
                    <span className={LABEL}>Accepted answers (one per line)</span>
                    <textarea
                      value={draft.shortAnswers}
                      onChange={(event) => updateDraft({ shortAnswers: event.target.value })}
                      rows={3}
                      required
                      placeholder={'Lagos\nEko'}
                      className={FIELD}
                    />
                  </label>
                )}

                <label className="mt-3 block">
                  <span className={LABEL}>Explanation (optional)</span>
                  <textarea
                    value={draft.explanation}
                    onChange={(event) => updateDraft({ explanation: event.target.value })}
                    rows={2}
                    maxLength={2000}
                    className={FIELD}
                  />
                </label>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="submit" disabled={busy} className={BTN}>
                    {draft.questionId ? 'Save question' : 'Add question'}
                  </button>
                  <button type="button" onClick={() => setDraft(null)} className={GHOST}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {questions.length === 0 && !draft && (
              <p className="mt-4 text-sm text-ink-secondary">
                No questions yet. Publish the quiz only after you add questions.
              </p>
            )}

            <ol className="mt-4 space-y-3">
              {questions.map((question, index) => (
                <li key={question.id} className="rounded-xl border border-white/10 bg-surface-base/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink-primary">
                        {index + 1}. {question.prompt}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {question.type.replace('_', ' ')} · {question.points} pts ·{' '}
                        {question.type === 'short_answer'
                          ? `accepted: ${question.correctOptionIds.join(', ')}`
                          : question.type === 'true_false'
                            ? `correct: ${question.correctOptionIds[0]}`
                            : `correct: ${question.correctOptionIds.join(', ')}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDraft(draftFromQuestion(question))}
                        className={GHOST}
                        disabled={busy}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeQuestion(question.id)}
                        className={GHOST}
                        disabled={busy}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {question.options.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
                      {question.options.map((option) => (
                        <li key={option.id}>
                          {question.correctOptionIds.includes(option.id) ? '✓ ' : '• '}
                          {option.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="space-y-6">
        {quiz && standalone && <QuizLinkManager quizId={quiz.id} links={links} />}

        {quiz && (
          <section className={CARD}>
            <h2 className="text-base font-semibold text-ink-primary">Proctoring</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              {quiz.proctoringEnabled
                ? 'Proctoring is on. Review behaviour events, risk flags and face photos per attempt.'
                : 'Proctoring is off for this quiz. Turn it on in the quiz settings to record behaviour events and face photos in the mobile app.'}
            </p>
            <div className="mt-4">
              <a href={`/instructor/quizzes/${quiz.id}/proctoring`} className={GHOST}>
                Open proctoring review
              </a>
            </div>
          </section>
        )}

        {quiz && (
          <section className={CARD}>
            <h2 className="text-base font-semibold text-ink-primary">Export results</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Choose a format. Each file has the quiz header, the attempt table and per-question
              statistics.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label>
                <span className={LABEL}>From date (optional)</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                  className={FIELD}
                />
              </label>
              <label>
                <span className={LABEL}>To date (optional)</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                  className={FIELD}
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Leave both empty to include every attempt. The range filters attempts by start date and
              includes both days.
            </p>
            {fromDate && toDate && toDate < fromDate ? (
              <p className="mt-4 text-sm text-red-200">The end date must be on or after the start date.</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={exportHref('docx')} className={GHOST}>
                  Word (.docx)
                </a>
                <a href={exportHref('xlsx')} className={GHOST}>
                  Excel (.xlsx)
                </a>
                <a href={exportHref('pdf')} className={GHOST}>
                  PDF (.pdf)
                </a>
              </div>
            )}
          </section>
        )}

        {quiz && (
          <section className={`${CARD} border-red-500/30`}>
            <h2 className="text-base font-semibold text-ink-primary">Delete quiz</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              This removes the quiz, its questions and its share links. You can delete a quiz only when
              it has no submitted attempts and no paid orders.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => void removeQuiz()}
                disabled={busy}
                className="inline-flex items-center justify-center rounded-full border border-red-500/40 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/10 disabled:opacity-50"
              >
                Delete quiz
              </button>
            </div>
          </section>
        )}

        <section className={CARD}>
          <h2 className="text-base font-semibold text-ink-primary">Submitted attempts</h2>
          {attempts.length === 0 ? (
            <p className="mt-2 text-sm text-ink-secondary">No submitted attempts yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th className="py-1 pr-3">Student</th>
                    <th className="py-1 pr-3">Score</th>
                    <th className="py-1 pr-3">Result</th>
                    <th className="py-1">Status</th>
                  </tr>
                </thead>
                <tbody className="text-ink-secondary">
                  {attempts.map((attempt) => (
                    <tr key={attempt.attemptId} className="border-t border-white/5">
                      <td className="py-2 pr-3">
                        <span className="text-ink-primary">{attempt.studentName}</span>
                        <span className="block text-ink-muted">{attempt.studentId ?? attempt.email}</span>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{attempt.scorePercent}%</td>
                      <td className="py-2 pr-3">{attempt.passed ? 'Pass' : 'Fail'}</td>
                      <td className="py-2">{attempt.status.replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
