import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { addScreenshotListener } from 'expo-screen-capture';
import {
  ApiError,
  getAttemptProctoring,
  getQuizAttempt,
  recordProctoringConsent,
  saveQuizAnswer,
  sendProctorEvent,
  submitQuizAttempt,
  uploadFacePhoto,
} from '../lib/api';
import type { AttemptQuestion, ProctoringStatus, QuizAttempt } from '../lib/types';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from './ui';
import { colors } from '../lib/theme';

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

/**
 * One quiz attempt runner, shared by the course quiz and the stand-alone quiz links
 * (SN-QZ-001 Phases 3 and 3b): questions while in progress, result after submit.
 */
export function QuizAttemptRunner({
  attemptId,
  backHref,
  resultBackHref,
  resultBackLabel,
}: {
  attemptId: string;
  backHref: string;
  resultBackHref: string;
  resultBackLabel: string;
}) {
  const router = useRouter();
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [proctor, setProctor] = useState<ProctoringStatus | null>(null);
  const [proctorBusy, setProctorBusy] = useState(false);
  const [proctorError, setProctorError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const captureBusyRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const submittedRef = useRef(false);
  const timerFiredRef = useRef(false);

  const load = useCallback(async () => {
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
      if (data.status === 'in_progress') {
        const status = await getAttemptProctoring(attemptId).catch(() => null);
        if (status) setProctor(status);
      }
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
    if (submittedRef.current) return;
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

  const faceProctoring = proctor?.enabled === true && proctor.proctoringMode === 'mobile';
  const monitoring = Boolean(
    inProgress && faceProctoring && proctor?.consentAt && proctor.referenceCaptured,
  );
  const readyForTimer = Boolean(
    inProgress &&
      attempt &&
      (attempt.proctoringEnabled !== true ||
        (proctor &&
          proctor.consentAt &&
          (proctor.proctoringMode !== 'mobile' || proctor.referenceCaptured))),
  );

  useEffect(() => {
    if (!readyForTimer || !attempt || attempt.timeLimitMinutes === null) {
      setRemaining(null);
      return;
    }
    // The server starts the time limit after consent (and the reference photo for mobile).
    const started = Date.parse(attempt.startedAt);
    const consented = attempt.consentAt ? Date.parse(attempt.consentAt) : 0;
    const reference = faceProctoring && proctor?.referenceCapturedAt ? Date.parse(proctor.referenceCapturedAt) : 0;
    const base = Number.isFinite(started) ? Math.max(started, consented || 0, reference || 0) : Date.now();
    const deadline = base + attempt.timeLimitMinutes * 60_000;
    const tick = () => {
      const seconds = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0 && !timerFiredRef.current) {
        timerFiredRef.current = true;
        void submit();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [readyForTimer, attempt, submit, faceProctoring, proctor?.referenceCapturedAt]);

  const refreshProctor = useCallback(async () => {
    const status = await getAttemptProctoring(attemptId).catch(() => null);
    if (status) setProctor(status);
  }, [attemptId]);

  async function agree(): Promise<void> {
    setProctorError(null);
    setProctorBusy(true);
    try {
      await recordProctoringConsent(attemptId);
      await refreshProctor();
    } catch (err) {
      setProctorError(err instanceof ApiError ? err.message : 'Cannot record your consent. Try again.');
    } finally {
      setProctorBusy(false);
    }
  }

  async function captureFace(kind: 'reference' | 'capture'): Promise<void> {
    if (captureBusyRef.current || !cameraRef.current) return;
    captureBusyRef.current = true;
    if (kind === 'reference') setProctorBusy(true);
    try {
      let lastError: unknown = new Error('empty');
      let uploaded = false;
      // The upload route refuses photos over 1.5 MB; retry with lower quality if the camera image is too large.
      for (const quality of [0.5, 0.25, 0.1]) {
        if (!cameraRef.current) break;
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality,
          skipProcessing: true,
        });
        if (!photo?.base64) {
          lastError = new Error('empty');
          continue;
        }
        try {
          await uploadFacePhoto(attemptId, kind, photo.base64);
          uploaded = true;
          break;
        } catch (err) {
          lastError = err;
          if (err instanceof ApiError && err.status === 422 && /1\.5 MB/i.test(err.message)) continue;
          throw err;
        }
      }
      if (!uploaded) throw lastError;
      if (kind === 'reference') {
        setProctorError(null);
        await refreshProctor();
      } else {
        setProctor((prev) => (prev ? { ...prev, photoCount: prev.photoCount + 1 } : prev));
      }
    } catch (err) {
      if (kind === 'reference') {
        setProctorError(err instanceof ApiError ? err.message : 'Cannot take the reference photo. Try again.');
      }
    } finally {
      captureBusyRef.current = false;
      if (kind === 'reference') setProctorBusy(false);
    }
  }

  // Interval face captures while proctoring is active (SN-QZ-001 Phase 4 s8).
  useEffect(() => {
    if (!monitoring) return;
    const every = Math.max(5, proctor?.intervalSeconds ?? 30) * 1000;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void captureFace('capture');
    }, every);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monitoring, proctor?.intervalSeconds]);

  // Screenshot detection while proctoring is active (SN-QZ-001 Phase 4 s8).
  useEffect(() => {
    if (!monitoring) return;
    const subscription = addScreenshotListener(() => {
      void sendProctorEvent(attemptId, 'screenshot').catch(() => undefined);
    });
    return () => subscription.remove();
  }, [monitoring, attemptId]);

  // Behaviour events: app background, screen minimised and app switch.
  useEffect(() => {
    if (!monitoring) return;
    const subscription = AppState.addEventListener('change', (next) => {
      const prev = appStateRef.current;
      if (next === prev) return;
      appStateRef.current = next;
      if (next === 'background') {
        void sendProctorEvent(attemptId, 'app_background').catch(() => undefined);
      } else if (next === 'inactive') {
        void sendProctorEvent(attemptId, 'screen_minimized').catch(() => undefined);
      } else if (next === 'active' && (prev === 'background' || prev === 'inactive')) {
        void sendProctorEvent(attemptId, 'app_switch').catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [monitoring, attemptId]);

  function choose(question: AttemptQuestion, optionId: string): void {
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

  const answeredCount = questions.filter((question) => isAnswered(answers[question.id])).length;

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.replace(backHref)} accessibilityRole="button">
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

            {attempt.status === 'in_progress' && proctor?.enabled && !proctor.consentAt ? (
              <View style={ui.card}>
                <Text style={styles.kicker}>Proctored quiz</Text>
                <Text style={ui.cardTitle}>Agree to proctoring before you start</Text>
                <Text style={ui.cardText}>
                  {proctor.proctoringMode === 'mobile'
                    ? `This quiz uses face proctoring. When you agree, the app takes one reference face photo and then a face photo every ${proctor.intervalSeconds} seconds while you answer. The app also records when it goes to the background, when the screen is minimised and when you switch back to it.`
                    : 'This quiz records basic proctoring on the web: tab switches, window focus changes and leaving fullscreen. The mobile app does not take face photos for this attempt.'}
                </Text>
                <Text style={ui.cardText}>
                  The photos and events are stored privately, seen only by your instructor, and deleted
                  after {proctor.retentionDays} days. Face matching is not automatic: your instructor
                  compares the photos during review. Without consent you cannot open the questions.
                </Text>
                {proctorError ? <ErrorNote message={proctorError} /> : null}
                <PrimaryButton
                  title={proctorBusy ? 'Recording consent…' : 'I agree and continue'}
                  onPress={() => void agree()}
                  loading={proctorBusy}
                />
              </View>
            ) : attempt.status === 'in_progress' && attempt.proctoringEnabled && !proctor ? (
              <View style={ui.card}>
                <Text style={styles.kicker}>Proctored quiz</Text>
                <Text style={ui.cardTitle}>Cannot load proctoring status</Text>
                <Text style={ui.cardText}>
                  The proctoring check could not be loaded, so the questions stay closed. Check your
                  connection and try again.
                </Text>
                {proctorError ? <ErrorNote message={proctorError} /> : null}
                <PrimaryButton title="Try again" variant="secondary" onPress={() => void refreshProctor()} />
              </View>
            ) : attempt.status === 'in_progress' &&
              proctor?.enabled &&
              proctor.proctoringMode === 'mobile' &&
              proctor.consentAt &&
              !proctor.referenceCaptured ? (
              <View style={ui.card}>
                <Text style={styles.kicker}>Proctored quiz</Text>
                <Text style={ui.cardTitle}>Take the reference photo</Text>
                <Text style={ui.cardText}>
                  Face the camera in good light. The photo is the reference for your instructor's review.
                </Text>
                {permission?.granted ? (
                  <>
                    <CameraView ref={cameraRef} facing="front" style={styles.camera} />
                    {proctorError ? <ErrorNote message={proctorError} /> : null}
                    <PrimaryButton
                      title={proctorBusy ? 'Uploading…' : 'Capture reference photo'}
                      onPress={() => void captureFace('reference')}
                      loading={proctorBusy}
                    />
                  </>
                ) : (
                  <>
                    <Text style={ui.cardText}>
                      Camera access is needed for proctoring. The quiz opens after the reference photo.
                    </Text>
                    <PrimaryButton
                      title="Allow camera"
                      onPress={() => void requestPermission().then(() => refreshProctor())}
                    />
                  </>
                )}
              </View>
            ) : attempt.status === 'in_progress' ? (
              <>
                {monitoring ? (
                  <View style={styles.monitorRow}>
                    <CameraView ref={cameraRef} facing="front" style={styles.monitorCamera} />
                    <Text style={ui.meta}>Proctoring active · {proctor?.photoCount ?? 0} photos</Text>
                  </View>
                ) : null}
                <Text style={ui.meta}>
                  {remaining !== null ? `Time left ${formatSeconds(remaining)} · ` : ''}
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
                          onChangeText={(text) => setAnswers((prev) => ({ ...prev, [question.id]: text }))}
                          onBlur={() =>
                            void saveQuizAnswer(
                              attemptId,
                              question.id,
                              typeof value === 'string' ? value : '',
                            ).catch(() => false)
                          }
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
                  title={resultBackLabel}
                  variant="secondary"
                  onPress={() => router.replace(resultBackHref)}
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
  camera: { width: '100%', height: 260, borderRadius: 16, marginTop: 8, overflow: 'hidden' },
  monitorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  monitorCamera: { width: 44, height: 44, borderRadius: 10, overflow: 'hidden' },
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
