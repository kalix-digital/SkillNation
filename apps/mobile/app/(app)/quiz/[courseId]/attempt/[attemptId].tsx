import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ApiError,
  getQuizAttempt,
  saveQuizAnswer,
  submitQuizAttempt,
} from '../../../../../lib/api';
import type { AttemptQuestion, QuizAttempt } from '../../../../../lib/types';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../../../components/ui';
import { colors } from '../../../../../lib/theme';

function isAnswered(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return false;
}

/** Deterministic shuffle of options for one attempt, matching the web runner (SN-DEC-085). */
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

function answerText(question: AttemptQuestion, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'No answer';
  if (question.type === 'short_answer') return String(value);
  const ids = Array.isArray(value) ? value : [value];
  return (
    ids
      .map((id) => question.options.find((option) => option.id === String(id))?.text ?? String(id))
      .join(', ') || 'No answer'
  );
}

function correctText(question: AttemptQuestion): string {
  if (question.type === 'short_answer') return (question.correctOptionIds ?? []).join(' or ');
  return (question.correctOptionIds ?? [])
    .map((id) => question.options.find((option) => option.id === id)?.text ?? id)
    .join(', ');
}

function formatSeconds(total: number): string {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Takes one quiz attempt (SN-QZ-001 Phase 3): questions while in progress, result after submit. */
export default function QuizAttemptScreen() {
  const router = useRouter();
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const submittedRef = useRef(false);

  const load = useCallback(async () => {
    if (!attemptId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getQuizAttempt(attemptId);
      setAttempt(data);
      const initial: Record<string, unknown> = {};
      for (const question of data.questions) {
        if (question.answer !== undefined && question.answer !== null) initial[question.id] = question.answer;
      }
      setAnswers(initial);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load this quiz.');
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    void load();
  }, [load]);

  const inProgress = attempt?.status === 'in_progress';

  const questions = useMemo(
    () =>
      (attempt?.questions ?? []).map((question) =>
        attempt?.randomizeOptions && question.options.length > 0
          ? { ...question, options: shuffleOptions(question, attempt.attemptId) }
          : question,
      ),
    [attempt],
  );

  const submit = useCallback(async () => {
    if (!attemptId || submittedRef.current) return;
    submittedRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await Promise.all(
        Object.entries(answers).map(([questionId, value]) =>
          saveQuizAnswer(attemptId, questionId, value).catch(() => false),
        ),
      );
      const result = await submitQuizAttempt(attemptId);
      setAttempt(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot submit the quiz. Try again.');
      submittedRef.current = false;
    } finally {
      setBusy(false);
    }
  }, [answers, attemptId]);

  useEffect(() => {
    if (!inProgress || !attempt || attempt.timeLimitMinutes === null) return;
    const deadline = new Date(attempt.startedAt).getTime() + attempt.timeLimitMinutes * 60_000;
    const tick = () => {
      const seconds = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) void submit();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [inProgress, attempt, submit]);

  function choose(question: AttemptQuestion, optionId: string): void {
    if (!attemptId) return;
    const current = answers[question.id];
    let next: unknown;
    if (question.type === 'multiple_choice') {
      const list = Array.isArray(current) ? (current as string[]) : [];
      next = list.includes(optionId) ? list.filter((item) => item !== optionId) : [...list, optionId];
    } else {
      next = optionId;
    }
    setAnswers((prev) => ({ ...prev, [question.id]: next }));
    void saveQuizAnswer(attemptId, question.id, next).catch(() => false);
  }

  function setShortAnswer(questionId: string, value: string): void {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function blurShortAnswer(questionId: string, value: string): void {
    if (attemptId) void saveQuizAnswer(attemptId, questionId, value).catch(() => false);
  }

  const answeredCount = questions.filter((question) => isAnswered(answers[question.id])).length;

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Text style={ui.link}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error && !attempt ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try again" variant="secondary" onPress={() => void load()} />
          </>
        ) : attempt ? (
          <>
            <Text style={ui.heading}>{attempt.title}</Text>

            {attempt.status === 'in_progress' ? (
              <>
                <Text style={ui.meta}>
                  {remaining !== null
                    ? `Time left ${formatSeconds(remaining)} · `
                    : ''}
                  {answeredCount} of {questions.length} answered
                </Text>

                {questions.map((question, index) => {
                  const value = answers[question.id];
                  return (
                    <View key={question.id} style={ui.card}>
                      <Text style={ui.cardTitle}>
                        {index + 1}. {question.prompt}
                      </Text>
                      <Text style={ui.meta}>{question.points} pts</Text>

                      {question.type === 'short_answer' ? (
                        <TextInput
                          value={typeof value === 'string' ? value : ''}
                          onChangeText={(text) => setShortAnswer(question.id, text)}
                          onBlur={() => blurShortAnswer(question.id, typeof value === 'string' ? value : '')}
                          maxLength={200}
                          placeholder="Type your answer"
                          placeholderTextColor={colors.textMuted}
                          style={ui.input}
                        />
                      ) : (
                        question.options.map((option) => {
                          const checked =
                            question.type === 'multiple_choice'
                              ? Array.isArray(value) && value.includes(option.id)
                              : value === option.id;
                          return (
                            <Pressable
                              key={option.id}
                              onPress={() => choose(question, option.id)}
                              accessibilityRole={question.type === 'multiple_choice' ? 'checkbox' : 'radio'}
                              accessibilityState={{ checked }}
                              style={styles.option}
                            >
                              <Text style={styles.marker}>
                                {question.type === 'multiple_choice'
                                  ? checked
                                    ? '☑'
                                    : '☐'
                                  : checked
                                    ? '◉'
                                    : '○'}
                              </Text>
                              <Text style={styles.optionText}>{option.text}</Text>
                            </Pressable>
                          );
                        })
                      )}
                    </View>
                  );
                })}

                {error ? <ErrorNote message={error} /> : null}
                <PrimaryButton
                  title={busy ? 'Submitting…' : 'Submit quiz'}
                  onPress={() => void submit()}
                  loading={busy}
                />
              </>
            ) : (
              <>
                <View style={ui.card}>
                  <Text style={styles.kicker}>Result</Text>
                  <Text style={styles.score}>
                    {attempt.scorePercent ?? 0}% — {attempt.passed ? 'Passed' : 'Not passed'}
                  </Text>
                  <Text style={ui.cardText}>
                    Pass mark {attempt.passPercent}% · {attempt.scorePoints ?? 0} of {attempt.totalPoints ?? 0}{' '}
                    points · answered {attempt.answeredCount}, unanswered {attempt.unansweredCount}
                    {attempt.status === 'timed_out' ? ' · time ran out' : ''}
                  </Text>
                </View>

                {attempt.questions.map((question, index) => (
                  <View key={question.id} style={ui.card}>
                    <View style={styles.resultHead}>
                      <Text style={styles.resultQuestion}>
                        {index + 1}. {question.prompt}
                      </Text>
                      <Text style={[styles.badge, question.isCorrect ? styles.badgePass : styles.badgeFail]}>
                        {question.isCorrect ? 'Correct' : 'Incorrect'} · {question.points} pts
                      </Text>
                    </View>
                    <Text style={ui.cardText}>Your answer: {answerText(question, question.answer)}</Text>
                    {!question.isCorrect ? (
                      <Text style={ui.cardText}>Correct answer: {correctText(question)}</Text>
                    ) : null}
                    {question.explanation ? <Text style={ui.meta}>{question.explanation}</Text> : null}
                  </View>
                ))}

                <PrimaryButton
                  title="Back to course quiz"
                  variant="secondary"
                  onPress={() => router.replace(`/quiz/${courseId}`)}
                />
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: 40 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    marginTop: 6,
  },
  marker: { color: colors.violet, fontSize: 16, lineHeight: 20 },
  optionText: { color: colors.text, fontSize: 14, flex: 1, lineHeight: 20 },
  kicker: { color: colors.violet, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  score: { color: colors.text, fontSize: 22, fontWeight: '800' },
  resultHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  resultQuestion: { color: colors.text, fontSize: 14, fontWeight: '700', flex: 1 },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgePass: { color: colors.success, backgroundColor: 'rgba(52,211,153,0.15)' },
  badgeFail: { color: colors.danger, backgroundColor: 'rgba(248,113,113,0.15)' },
});
