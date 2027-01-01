'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { AttemptQuestion, QuizAttempt } from '@/modules/quiz';

const CARD = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const OPTION = 'flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-surface-base/50 p-3 text-sm text-ink-primary hover:border-violet-accent/50';

function optionText(question: AttemptQuestion, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'No answer';
  if (question.type === 'short_answer') return String(value);
  const ids = Array.isArray(value) ? value : [value];
  const text = ids
    .map((id) => question.options.find((option) => option.id === String(id))?.text ?? String(id))
    .join(', ');
  return text || 'No answer';
}

function correctText(question: AttemptQuestion): string {
  if (question.type === 'short_answer') return (question.correctOptionIds ?? []).join(' or ');
  return (question.correctOptionIds ?? [])
    .map((id) => question.options.find((option) => option.id === id)?.text ?? id)
    .join(', ');
}

function isAnswered(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return false;
}

/** Deterministic shuffle of options for one attempt (the server keeps question order stable). */
function shuffleOptions(question: AttemptQuestion, seed: string): AttemptQuestion['options'] {
  return [...question.options]
    .map((option) => {
      const input = `${seed}:${question.id}:${option.id}`;
      let hash = 0;
      for (let i = 0; i < input.length; i += 1) hash = (hash * 31 + input.charCodeAt(i)) | 0;
      return { option, key: Math.abs(hash) };
    })
    .sort((a, b) => a.key - b.key || a.option.id.localeCompare(b.option.id))
    .map((item) => item.option);
}

export function QuizRunner({ attempt: initialAttempt }: { attempt: QuizAttempt }) {
  const randomizeOptions = initialAttempt.randomizeOptions === true;
  const [attempt, setAttempt] = useState(initialAttempt);
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {};
    for (const question of initialAttempt.questions) {
      if (question.answer !== undefined) initial[question.id] = question.answer;
    }
    return initial;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const submittedRef = useRef(false);

  const inProgress = attempt.status === 'in_progress';

  const questions = useMemo(
    () =>
      attempt.questions.map((question) =>
        randomizeOptions && question.options.length > 0
          ? { ...question, options: shuffleOptions(question, attempt.attemptId) }
          : question,
      ),
    [attempt.questions, attempt.attemptId, randomizeOptions],
  );

  async function persistAnswer(questionId: string, value: unknown): Promise<void> {
    try {
      await fetch(`/api/v1/quiz-attempts/${attempt.attemptId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, answer: value }),
      });
    } catch {
      // The submit call saves every answer again, so a dropped autosave is not fatal.
    }
  }

  function setAnswer(questionId: string, value: unknown, saveNow: boolean): void {
    setAnswers((current) => ({ ...current, [questionId]: value }));
    if (saveNow) void persistAnswer(questionId, value);
  }

  async function submit(): Promise<void> {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const entries = Object.entries(answers);
      await Promise.all(
        entries.map(([questionId, value]) =>
          fetch(`/api/v1/quiz-attempts/${attempt.attemptId}/answer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ questionId, answer: value }),
          }).catch(() => undefined),
        ),
      );
      const response = await fetch(`/api/v1/quiz-attempts/${attempt.attemptId}/submit`, {
        method: 'POST',
      });
      const payload = (await response.json()) as {
        data?: QuizAttempt;
        error?: { message?: string };
      };
      if (!response.ok || !payload.data) {
        setError(payload.error?.message ?? 'The quiz could not be submitted.');
        submittedRef.current = false;
        return;
      }
      setAttempt(payload.data);
    } catch {
      setError('The quiz could not be submitted. Check your connection and try again.');
      submittedRef.current = false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!inProgress || attempt.timeLimitMinutes === null) return;
    const deadline = new Date(attempt.startedAt).getTime() + attempt.timeLimitMinutes * 60_000;
    const tick = () => {
      const seconds = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) void submit();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
    // submit is stable enough for this effect; restarting on attempt state change would reset the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inProgress, attempt.timeLimitMinutes, attempt.startedAt]);

  if (!inProgress) {
    return (
      <div className="space-y-4">
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Result</p>
              <h2 className="mt-1 text-2xl font-bold text-ink-primary">
                {attempt.scorePercent ?? 0}% — {attempt.passed ? 'Passed' : 'Not passed'}
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Pass mark {attempt.passPercent}% · {attempt.scorePoints ?? 0} of {attempt.totalPoints ?? 0} points ·
                answered {attempt.answeredCount}, unanswered {attempt.unansweredCount}
                {attempt.status === 'timed_out' ? ' · time ran out' : ''}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                attempt.passed ? 'bg-[#34D399]/20 text-[#6EE7B7]' : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {attempt.passed ? 'Pass' : 'Fail'}
            </span>
          </div>
        </section>

        <section className="space-y-3">
          {attempt.questions.map((question, index) => (
            <div key={question.id} className={CARD}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-ink-primary">
                  {index + 1}. {question.prompt}
                </p>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    question.isCorrect
                      ? 'bg-[#34D399]/20 text-[#6EE7B7]'
                      : 'bg-red-500/15 text-red-300'
                  }`}
                >
                  {question.isCorrect ? 'Correct' : 'Incorrect'} · {question.points} pts
                </span>
              </div>
              <p className="mt-2 text-sm text-ink-secondary">
                Your answer: <span className="text-ink-primary">{optionText(question, question.answer)}</span>
              </p>
              {!question.isCorrect && (
                <p className="mt-1 text-sm text-ink-secondary">
                  Correct answer: <span className="text-ink-primary">{correctText(question)}</span>
                </p>
              )}
              {question.explanation && (
                <p className="mt-2 text-xs text-ink-muted">{question.explanation}</p>
              )}
            </div>
          ))}
        </section>
      </div>
    );
  }

  const answeredCount = attempt.questions.filter((question) => isAnswered(answers[question.id])).length;

  return (
    <div className="space-y-4">
      {remaining !== null && (
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-surface-base/60 px-4 py-2 text-sm text-ink-secondary">
          <span>Time left</span>
          <span className="font-semibold tabular-nums text-ink-primary">
            {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
          </span>
        </div>
      )}

      {questions.map((question, index) => (
        <div key={question.id} className={CARD}>
          <p className="text-sm font-semibold text-ink-primary">
            {index + 1}. {question.prompt}
          </p>
          <p className="mt-1 text-xs text-ink-muted">{question.points} pts</p>

          {question.type === 'short_answer' ? (
            <input
              type="text"
              value={typeof answers[question.id] === 'string' ? (answers[question.id] as string) : ''}
              onChange={(event) => setAnswer(question.id, event.target.value, false)}
              onBlur={(event) => void persistAnswer(question.id, event.target.value)}
              maxLength={200}
              placeholder="Type your answer"
              className={FIELD}
            />
          ) : (
            <div className="mt-3 space-y-2">
              {question.options.map((option) => {
                const value = answers[question.id];
                const checked =
                  question.type === 'multiple_choice'
                    ? Array.isArray(value) && value.includes(option.id)
                    : value === option.id;
                return (
                  <label key={option.id} className={OPTION}>
                    <input
                      type={question.type === 'multiple_choice' ? 'checkbox' : 'radio'}
                      name={question.id}
                      checked={checked}
                      onChange={() => {
                        if (question.type === 'multiple_choice') {
                          const current = Array.isArray(value) ? (value as string[]) : [];
                          const next = checked
                            ? current.filter((item) => item !== option.id)
                            : [...current, option.id];
                          setAnswer(question.id, next, true);
                        } else {
                          setAnswer(question.id, option.id, true);
                        }
                      }}
                      className="mt-0.5"
                    />
                    <span>{option.text}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-ink-muted">
          {answeredCount} of {questions.length} answered
        </span>
        <button type="button" onClick={() => void submit()} disabled={busy} className="btn-primary disabled:opacity-50">
          {busy ? 'Submitting…' : 'Submit quiz'}
        </button>
      </div>
    </div>
  );
}
