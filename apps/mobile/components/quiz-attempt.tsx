import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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
import { Logo, RoundButton } from './brand';
import { ErrorNote, PrimaryButton, ProgressBar, Screen, styles as ui } from './ui';
import { colors, gradients } from '../lib/theme';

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
  if (total >= 3600) {
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function questionHint(type: AttemptQuestion['type']): string {
  if (type === 'multiple_choice') return 'Select all that apply';
  if (type === 'true_false') return 'Choose true or false';
  if (type === 'short_answer') return 'Write a short answer';
  return 'Choose one answer';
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
  const answeredPercent = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
  const scorePercent = attempt?.scorePercent ?? 0;
  const timerLow = remaining !== null && remaining <= 60;

  const gateCard = (icon: React.ComponentProps<typeof Ionicons>['name'], kicker: string, title: string, children: React.ReactNode) => (
    <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gateCard}>
      <View style={styles.gateHead}>
        <View style={styles.gateIcon}>
          <Ionicons name={icon} size={24} color={colors.violet} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.gateKicker}>{kicker}</Text>
          <Text style={styles.gateTitle}>{title}</Text>
        </View>
      </View>
      {children}
    </LinearGradient>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <RoundButton icon="arrow-back" label="Go back" onPress={() => router.replace(backHref)} />
          <Logo size="sm" />
          {remaining !== null && inProgress ? (
            <View style={[styles.timerPill, timerLow ? styles.timerPillLow : null]}>
              <Ionicons name="timer-outline" size={14} color={timerLow ? colors.danger : colors.ember} />
              <Text style={[styles.timerText, timerLow ? { color: colors.danger } : null]}>
                {formatSeconds(remaining)}
              </Text>
            </View>
          ) : (
            <View style={{ width: 42 }} />
          )}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error && !attempt ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try Again" variant="secondary" onPress={() => void load()} />
          </>
        ) : attempt ? (
          <>
            {attempt.status === 'in_progress' && proctor?.enabled && !proctor.consentAt
              ? gateCard(
                  'shield-checkmark-outline',
                  'Proctored Quiz',
                  'Agree to proctoring before you start',
                  <>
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
                      title={proctorBusy ? 'Recording consent…' : 'I Agree and Continue'}
                      icon="arrow-forward"
                      onPress={() => void agree()}
                      loading={proctorBusy}
                    />
                  </>
                )
              : attempt.status === 'in_progress' && attempt.proctoringEnabled && !proctor
                ? gateCard(
                    'shield-checkmark-outline',
                    'Proctored Quiz',
                    'Cannot load proctoring status',
                    <>
                      <Text style={ui.cardText}>
                        The proctoring check could not be loaded, so the questions stay closed. Check your
                        connection and try again.
                      </Text>
                      {proctorError ? <ErrorNote message={proctorError} /> : null}
                      <PrimaryButton
                        title="Try Again"
                        variant="secondary"
                        icon="refresh-outline"
                        onPress={() => void refreshProctor()}
                      />
                    </>
                  )
                : attempt.status === 'in_progress' &&
                    proctor?.enabled &&
                    proctor.proctoringMode === 'mobile' &&
                    proctor.consentAt &&
                    !proctor.referenceCaptured
                  ? gateCard(
                      'camera-outline',
                      'Proctored Quiz',
                      'Take the reference photo',
                      <>
                        <Text style={ui.cardText}>
                          Face the camera in good light. The photo is the reference for your instructor's review.
                        </Text>
                        {permission?.granted ? (
                          <>
                            <CameraView ref={cameraRef} facing="front" style={styles.camera} />
                            {proctorError ? <ErrorNote message={proctorError} /> : null}
                            <PrimaryButton
                              title={proctorBusy ? 'Uploading…' : 'Capture Reference Photo'}
                              icon="camera-outline"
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
                              title="Allow Camera"
                              icon="camera-outline"
                              onPress={() => void requestPermission().then(() => refreshProctor())}
                            />
                          </>
                        )}
                      </>
                    )
                  : attempt.status === 'in_progress'
                    ? (
                      <>
                        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headCard}>
                          <View style={styles.headGlow} />
                          {monitoring ? (
                            <View style={styles.monitorRow}>
                              <View style={styles.monitorCameraWrap}>
                                <CameraView ref={cameraRef} facing="front" style={styles.monitorCamera} />
                              </View>
                              <View style={{ flex: 1 }}>
                                <View style={styles.monitorTitleRow}>
                                  <View style={styles.liveDot} />
                                  <Text style={styles.monitorTitle}>Proctoring Active</Text>
                                </View>
                                <Text style={ui.meta}>{proctor?.photoCount ?? 0} photos taken</Text>
                              </View>
                            </View>
                          ) : null}
                          <Text style={styles.headKicker}>
                            {attempt.proctoringEnabled ? 'Proctored Quiz' : 'Quiz in Progress'}
                          </Text>
                          <Text style={styles.headTitle}>{attempt.title}</Text>
                          <View style={styles.headProgressRow}>
                            <Text style={styles.headProgressText}>
                              {answeredCount} of {questions.length} answered
                            </Text>
                            <Text style={styles.headProgressPercent}>{answeredPercent}%</Text>
                          </View>
                          <ProgressBar percent={answeredPercent} />
                        </LinearGradient>

                        {questions.map((question, index) => {
                          const value = answers[question.id];
                          const multiple = question.type === 'multiple_choice';
                          return (
                            <View key={question.id} style={styles.questionCard}>
                              <View style={styles.qHead}>
                                <LinearGradient colors={gradients.purple} style={styles.qBadge}>
                                  <Text style={styles.qBadgeText}>{index + 1}</Text>
                                </LinearGradient>
                                <View style={{ flex: 1, gap: 5 }}>
                                  <Text style={styles.qPrompt}>{question.prompt}</Text>
                                  <View style={styles.qMetaRow}>
                                    <Text style={ui.meta}>{questionHint(question.type)}</Text>
                                    <View style={styles.pointsPill}>
                                      <Ionicons name="star" size={10} color={colors.gold} />
                                      <Text style={styles.pointsText}>
                                        {question.points} {question.points === 1 ? 'pt' : 'pts'}
                                      </Text>
                                    </View>
                                  </View>
                                </View>
                              </View>

                              {question.type === 'short_answer' ? (
                                <View style={styles.answerWrap}>
                                  <Ionicons name="create-outline" size={18} color={colors.textMuted} style={styles.answerIcon} />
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
                                    style={styles.answerInput}
                                  />
                                </View>
                              ) : (
                                question.options.map((option) => {
                                  const checked = multiple
                                    ? Array.isArray(value) && value.includes(option.id)
                                    : value === option.id;
                                  const iconName: React.ComponentProps<typeof Ionicons>['name'] = multiple
                                    ? checked
                                      ? 'checkbox'
                                      : 'square-outline'
                                    : checked
                                      ? 'radio-button-on'
                                      : 'radio-button-off';
                                  return (
                                    <Pressable
                                      key={option.id}
                                      onPress={() => choose(question, option.id)}
                                      accessibilityRole={multiple ? 'checkbox' : 'radio'}
                                      accessibilityState={{ checked }}
                                      style={[styles.option, checked ? styles.optionChecked : null]}
                                    >
                                      <Ionicons
                                        name={iconName}
                                        size={20}
                                        color={checked ? colors.ember : colors.textMuted}
                                        style={styles.optionIcon}
                                      />
                                      <Text style={[styles.optionText, checked ? styles.optionTextChecked : null]}>
                                        {option.text}
                                      </Text>
                                    </Pressable>
                                  );
                                })
                              )}
                            </View>
                          );
                        })}

                        {error ? <ErrorNote message={error} /> : null}
                        <View style={styles.saveNote}>
                          <Ionicons name="cloud-done-outline" size={15} color={colors.textMuted} />
                          <Text style={ui.meta}>Your answers save as you go.</Text>
                        </View>
                        <PrimaryButton
                          title={busy ? 'Submitting…' : 'Submit Quiz'}
                          icon="checkmark-done"
                          onPress={() => void submit()}
                          loading={busy}
                        />
                      </>
                    )
                    : (
                      <>
                        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.resultHero}>
                          <View style={styles.resultGlow} />
                          <LinearGradient colors={gradients.amber} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.resultIcon}>
                            <Ionicons name="trophy" size={30} color="#3B1D00" />
                          </LinearGradient>
                          <Text style={styles.headKicker}>Quiz Result</Text>
                          <Text style={styles.resultScore}>{scorePercent}%</Text>
                          <View style={[styles.resultPill, attempt.passed ? styles.resultPillPass : styles.resultPillFail]}>
                            <Ionicons
                              name={attempt.passed ? 'checkmark-circle' : 'close-circle'}
                              size={14}
                              color={attempt.passed ? colors.success : colors.danger}
                            />
                            <Text style={[styles.resultPillText, { color: attempt.passed ? colors.success : colors.danger }]}>
                              {attempt.passed ? 'Passed' : 'Not Passed'}
                            </Text>
                          </View>
                          <Text style={styles.resultTitle}>{attempt.title}</Text>
                          <Text style={styles.resultMeta}>
                            Pass mark {attempt.passPercent}%
                            {attempt.status === 'timed_out' ? ' · time ran out' : ''}
                          </Text>
                          <View style={styles.resultBar}>
                            <ProgressBar percent={scorePercent} height={8} />
                          </View>
                        </LinearGradient>

                        <View style={styles.statsRow}>
                          <View style={styles.statCard}>
                            <Ionicons name="star-outline" size={18} color={colors.gold} />
                            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                              {attempt.scorePoints ?? 0}/{attempt.totalPoints ?? 0}
                            </Text>
                            <Text style={styles.statLabel}>Points</Text>
                          </View>
                          <View style={styles.statCard}>
                            <Ionicons name="checkmark-done-outline" size={18} color={colors.success} />
                            <Text style={styles.statValue}>{attempt.answeredCount}</Text>
                            <Text style={styles.statLabel}>Answered</Text>
                          </View>
                          <View style={styles.statCard}>
                            <Ionicons name="help-circle-outline" size={18} color={colors.violet} />
                            <Text style={styles.statValue}>{attempt.unansweredCount}</Text>
                            <Text style={styles.statLabel}>Skipped</Text>
                          </View>
                          <View style={styles.statCard}>
                            <Ionicons name="time-outline" size={18} color={colors.ember} />
                            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                              {attempt.durationSeconds !== null ? formatSeconds(attempt.durationSeconds) : '—'}
                            </Text>
                            <Text style={styles.statLabel}>Time</Text>
                          </View>
                        </View>

                        <View style={styles.reviewHeadRow}>
                          <Ionicons name="list-outline" size={19} color={colors.violet} />
                          <Text style={ui.sectionTitle}>Answer Review</Text>
                        </View>

                        {attempt.questions.map((question, index) => (
                          <View
                            key={question.id}
                            style={[
                              styles.reviewCard,
                              { borderLeftColor: question.isCorrect ? colors.success : colors.danger },
                            ]}
                          >
                            <View style={styles.reviewHead}>
                              <View
                                style={[
                                  styles.reviewMark,
                                  { backgroundColor: question.isCorrect ? 'rgba(52,211,153,0.14)' : 'rgba(248,113,113,0.14)' },
                                ]}
                              >
                                <Ionicons
                                  name={question.isCorrect ? 'checkmark' : 'close'}
                                  size={15}
                                  color={question.isCorrect ? colors.success : colors.danger}
                                />
                              </View>
                              <Text style={styles.reviewQuestion}>
                                {index + 1}. {question.prompt}
                              </Text>
                            </View>
                            <View style={styles.reviewMetaRow}>
                              <View
                                style={[
                                  styles.badge,
                                  question.isCorrect ? styles.badgePass : styles.badgeFail,
                                ]}
                              >
                                <Text style={[styles.badgeText, { color: question.isCorrect ? colors.success : colors.danger }]}>
                                  {question.isCorrect ? 'Correct' : 'Incorrect'}
                                </Text>
                              </View>
                              <Text style={ui.meta}>
                                {question.points} {question.points === 1 ? 'pt' : 'pts'}
                              </Text>
                            </View>
                            <Text style={ui.cardText}>
                              <Text style={styles.answerLabel}>Your answer: </Text>
                              {answerText(question, question.answer)}
                            </Text>
                            {!question.isCorrect ? (
                              <Text style={ui.cardText}>
                                <Text style={styles.correctLabel}>Correct answer: </Text>
                                {correctText(question)}
                              </Text>
                            ) : null}
                            {question.explanation ? (
                              <View style={styles.explainBox}>
                                <Ionicons name="bulb-outline" size={15} color={colors.gold} style={{ marginTop: 1 }} />
                                <Text style={styles.explainText}>{question.explanation}</Text>
                              </View>
                            ) : null}
                          </View>
                        ))}

                        <PrimaryButton
                          title={resultBackLabel}
                          icon="arrow-back"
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
  content: { padding: 18, paddingBottom: 48, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  loader: { marginVertical: 60 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 70,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255,138,31,0.45)',
    backgroundColor: 'rgba(255,138,31,0.12)',
    justifyContent: 'center',
  },
  timerPillLow: { borderColor: 'rgba(248,113,113,0.5)', backgroundColor: 'rgba(248,113,113,0.12)' },
  timerText: { color: colors.ember, fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  gateCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    padding: 18,
    gap: 10,
    overflow: 'hidden',
  },
  gateHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  gateIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: 'rgba(167,139,250,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateKicker: {
    color: colors.ember,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  gateTitle: { color: colors.text, fontSize: 18, fontWeight: '800', lineHeight: 24, marginTop: 2 },
  camera: { width: '100%', height: 260, borderRadius: 16, marginTop: 2, overflow: 'hidden' },
  headCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    padding: 18,
    gap: 8,
    overflow: 'hidden',
  },
  headGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -70,
    top: -70,
    backgroundColor: 'rgba(255,138,31,0.16)',
  },
  headKicker: {
    color: colors.ember,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  headTitle: { color: colors.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.3, lineHeight: 27 },
  headProgressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  headProgressText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
  headProgressPercent: { color: colors.text, fontSize: 13, fontWeight: '800' },
  monitorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(19,11,43,0.55)',
    borderColor: 'rgba(167,139,250,0.25)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    marginBottom: 4,
  },
  monitorCameraWrap: { borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  monitorCamera: { width: 44, height: 44 },
  monitorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  monitorTitle: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
  questionCard: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  qHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  qBadge: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  qBadgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  qPrompt: { color: colors.text, fontSize: 15.5, fontWeight: '700', lineHeight: 21 },
  qMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,200,61,0.10)',
    borderColor: 'rgba(255,200,61,0.3)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pointsText: { color: colors.gold, fontSize: 10.5, fontWeight: '800' },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    marginTop: 4,
    backgroundColor: 'rgba(7,3,15,0.35)',
  },
  optionChecked: {
    borderColor: colors.violet,
    backgroundColor: 'rgba(124,58,237,0.24)',
  },
  optionIcon: { marginTop: 0 },
  optionText: { color: colors.textSecondary, fontSize: 14, flex: 1, lineHeight: 21 },
  optionTextChecked: { color: colors.text, fontWeight: '700' },
  answerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(7,3,15,0.45)',
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    marginTop: 4,
  },
  answerIcon: { marginRight: 8 },
  answerInput: { flex: 1, paddingVertical: 13, color: colors.text, fontSize: 14.5 },
  saveNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  resultHero: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    padding: 20,
    gap: 6,
    alignItems: 'center',
    overflow: 'hidden',
  },
  resultGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -110,
    backgroundColor: 'rgba(255,200,61,0.14)',
  },
  resultIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  resultScore: { color: colors.text, fontSize: 46, fontWeight: '800', letterSpacing: -1.4, lineHeight: 52 },
  resultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  resultPillPass: { backgroundColor: 'rgba(52,211,153,0.12)', borderColor: 'rgba(52,211,153,0.4)' },
  resultPillFail: { backgroundColor: 'rgba(248,113,113,0.12)', borderColor: 'rgba(248,113,113,0.4)' },
  resultPillText: { fontSize: 12.5, fontWeight: '800' },
  resultTitle: { color: colors.text, fontSize: 16.5, fontWeight: '800', textAlign: 'center', marginTop: 4, lineHeight: 22 },
  resultMeta: { color: colors.textSecondary, fontSize: 12.5, textAlign: 'center' },
  resultBar: { alignSelf: 'stretch', marginTop: 8 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 3,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { color: colors.text, fontSize: 16, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  reviewHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  reviewCard: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 18,
    padding: 15,
    gap: 8,
  },
  reviewHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  reviewMark: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  reviewQuestion: { color: colors.text, fontSize: 14, fontWeight: '700', flex: 1, lineHeight: 20 },
  reviewMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgePass: { backgroundColor: 'rgba(52,211,153,0.15)' },
  badgeFail: { backgroundColor: 'rgba(248,113,113,0.15)' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  answerLabel: { color: colors.textSecondary, fontWeight: '700' },
  correctLabel: { color: colors.success, fontWeight: '700' },
  explainBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255,200,61,0.08)',
    borderColor: 'rgba(255,200,61,0.25)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  explainText: { color: colors.textSecondary, fontSize: 12.5, lineHeight: 18, flex: 1 },
});
