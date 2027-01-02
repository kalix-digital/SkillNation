import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../../../components/brand';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { ApiError, apiBaseUrl, getQuizLink, startQuizLinkAttempt, verifyQuizLinkCode } from '../../../../lib/api';
import { colors, gradients } from '../../../../lib/theme';
import type { StudentQuizLink } from '../../../../lib/types';

function windowText(link: StudentQuizLink): string | null {
  if (link.windowState === 'not_open_yet') {
    return link.opensAt ? `This quiz is not open yet. It opens ${new Date(link.opensAt).toLocaleString()}.` : 'This quiz is not open yet.';
  }
  if (link.windowState === 'closed') return 'This quiz is closed.';
  return null;
}

/** Stand-alone quiz link entry (SN-QZ-001 Phase 2 link, mobile): gates, payment handoff and start. */
export default function QuizLinkScreen() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token: string }>();
  const [link, setLink] = useState<StudentQuizLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setLink(await getQuizLink(token));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load this quiz link.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function verify(): Promise<void> {
    if (!token) return;
    setActionError(null);
    setBusy(true);
    try {
      const ok = await verifyQuizLinkCode(token, code.trim());
      if (ok) {
        setCode('');
        await load();
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Cannot check the access code.');
    } finally {
      setBusy(false);
    }
  }

  async function start(): Promise<void> {
    if (!token || !link) return;
    setActionError(null);
    if (link.inProgressAttemptId) {
      router.push(`/quiz-link/${token}/attempt/${link.inProgressAttemptId}`);
      return;
    }
    setBusy(true);
    try {
      const attemptId = await startQuizLinkAttempt(token);
      router.push(`/quiz-link/${token}/attempt/${attemptId}`);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Cannot start the quiz.');
    } finally {
      setBusy(false);
    }
  }

  const attemptsLimit =
    link && link.maxAttempts !== null && link.attemptLimit !== null
      ? Math.min(link.maxAttempts, link.attemptLimit)
      : link
        ? (link.maxAttempts ?? link.attemptLimit)
        : null;
  const attemptsLeft = link && attemptsLimit !== null ? Math.max(0, attemptsLimit - link.attemptsUsed) : null;
  const needsCode = Boolean(link?.requiresCode && !link.codeVerified);
  const needsPayment = Boolean(link?.paymentRequired && !link.paid);
  const priceLabel =
    link?.priceMinor !== null && link?.currency
      ? link.currency === 'NGN'
        ? `\u20A6${(link.priceMinor! / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
        : `${link.currency} ${(link.priceMinor! / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
      : null;

  const statusLabel = link
    ? link.passed
      ? 'Passed'
      : link.attemptsUsed > 0
        ? 'Not passed'
        : 'New'
    : '';
  const closedNote = link ? windowText(link) : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <RoundButton icon="arrow-back" label="Go back" onPress={() => router.back()} />
          <Logo size="sm" />
          <View style={{ width: 42 }} />
        </View>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try Again" variant="secondary" onPress={() => void load()} />
          </>
        ) : !link ? (
          <View style={[ui.card, styles.emptyCard]}>
            <View style={styles.emptyIcon}>
              <Ionicons name="link-outline" size={28} color={colors.textMuted} />
            </View>
            <Text style={ui.cardTitle}>This quiz link is not available</Text>
            <Text style={[ui.cardText, { textAlign: 'center' }]}>
              The link was revoked, the quiz is not published, or the address is not correct. Ask the
              instructor for a current link.
            </Text>
          </View>
        ) : (
          <>
            <LinearGradient
              colors={gradients.hero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.heroGlow} />
              <View style={styles.heroIconWrap}>
                <LinearGradient colors={gradients.purple} style={styles.heroIcon}>
                  <Ionicons name="help-buoy" size={26} color="#FFFFFF" />
                </LinearGradient>
              </View>
              <Text style={styles.kicker}>Online Quiz</Text>
              <Text style={styles.heroTitle}>{link.title}</Text>
              <View style={styles.pillRow}>
                <View style={styles.heroPill}>
                  <Ionicons name="list-outline" size={13} color={colors.violet} />
                  <Text style={styles.heroPillText}>{link.questionCount} questions</Text>
                </View>
                <View style={styles.heroPill}>
                  <Ionicons name="ribbon-outline" size={13} color={colors.violet} />
                  <Text style={styles.heroPillText}>{link.passPercent}% to pass</Text>
                </View>
                <View style={styles.heroPill}>
                  <Ionicons name="time-outline" size={13} color={colors.violet} />
                  <Text style={styles.heroPillText}>
                    {link.timeLimitMinutes ? `${link.timeLimitMinutes} min` : 'No time limit'}
                  </Text>
                </View>
                {attemptsLimit !== null ? (
                  <View style={styles.heroPill}>
                    <Ionicons name="repeat-outline" size={13} color={colors.violet} />
                    <Text style={styles.heroPillText}>{attemptsLimit} attempts</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.windowRow}>
                <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.windowText}>
                  {link.opensAt ? `Opens ${new Date(link.opensAt).toLocaleString()}` : 'No opening time'} ·{' '}
                  {link.closesAt ? `Closes ${new Date(link.closesAt).toLocaleString()}` : 'No closing time'}
                </Text>
              </View>
            </LinearGradient>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Ionicons name="trophy-outline" size={19} color={colors.gold} />
                <Text style={styles.statValue}>
                  {link.bestPercent === null ? '—' : `${link.bestPercent}%`}
                </Text>
                <Text style={styles.statLabel}>Best score</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="repeat-outline" size={19} color={colors.violet} />
                <Text style={styles.statValue}>
                  {link.attemptsUsed}
                  {attemptsLimit !== null ? `/${attemptsLimit}` : ''}
                </Text>
                <Text style={styles.statLabel}>Attempts</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons
                  name={link.passed ? 'checkmark-circle-outline' : 'speedometer-outline'}
                  size={19}
                  color={link.passed ? colors.success : colors.ember}
                />
                <Text
                  style={[styles.statValue, link.passed ? { color: colors.success } : null]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {statusLabel}
                </Text>
                <Text style={styles.statLabel}>Status</Text>
              </View>
            </View>

            {closedNote ? (
              <View style={styles.noticeCard}>
                <Ionicons name="hourglass-outline" size={20} color={colors.ember} />
                <Text style={[ui.cardText, { flex: 1 }]}>{closedNote}</Text>
              </View>
            ) : (
              <>
                <ErrorNote message={actionError} />

                {needsCode ? (
                  <View style={ui.card}>
                    <View style={styles.cardHead}>
                      <View style={styles.cardIcon}>
                        <Ionicons name="key-outline" size={18} color={colors.violet} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={ui.cardTitle}>Enter Access Code</Text>
                        <Text style={ui.cardText}>This quiz needs the code from your instructor.</Text>
                      </View>
                    </View>
                    <Field
                      label="Access code"
                      icon="key-outline"
                      value={code}
                      onChangeText={setCode}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={32}
                      placeholder="Enter the access code"
                    />
                    <PrimaryButton
                      title={busy ? 'Checking…' : 'Enter Code'}
                      icon="arrow-forward"
                      onPress={() => void verify()}
                      loading={busy}
                    />
                  </View>
                ) : needsPayment ? (
                  <LinearGradient
                    colors={gradients.card}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.payCard}
                  >
                    <View style={styles.payHead}>
                      <View style={styles.payIcon}>
                        <Ionicons name="card-outline" size={22} color={colors.gold} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.kicker}>Payment Required</Text>
                        <Text style={styles.payPrice}>{priceLabel ?? 'Paid quiz'}</Text>
                      </View>
                    </View>
                    <Text style={ui.cardText}>
                      Complete the payment on the ednori website with the same account, then come back
                      here to start the quiz.
                    </Text>
                    <PrimaryButton
                      title="Open Quiz Link on the Website"
                      icon="open-outline"
                      onPress={() => void Linking.openURL(`${apiBaseUrl()}/quiz/${token ?? ''}`)}
                    />
                    <PrimaryButton
                      title="Payment Done, Refresh"
                      icon="refresh-outline"
                      variant="secondary"
                      onPress={() => void load()}
                    />
                  </LinearGradient>
                ) : link.inProgressAttemptId ? (
                  <PrimaryButton
                    title="Resume Quiz"
                    icon="play"
                    onPress={() => void start()}
                    loading={busy}
                  />
                ) : attemptsLeft !== null && attemptsLeft <= 0 ? (
                  <View style={[ui.card, styles.limitCard]}>
                    <Ionicons name="lock-closed-outline" size={20} color={colors.ember} />
                    <Text style={[ui.cardText, { flex: 1 }]}>You have used all attempts for this quiz.</Text>
                  </View>
                ) : (
                  <PrimaryButton
                    title={link.passed ? 'Take Quiz Again' : 'Start Quiz'}
                    icon="arrow-forward"
                    onPress={() => void start()}
                    loading={busy}
                  />
                )}
              </>
            )}

            <View style={ui.card}>
              <View style={styles.cardHead}>
                <Ionicons name="information-circle-outline" size={18} color={colors.violet} />
                <Text style={ui.cardTitle}>Before You Start</Text>
              </View>
              <View style={styles.tipRow}>
                <Ionicons name="alarm-outline" size={16} color={colors.ember} style={styles.tipIcon} />
                <Text style={[ui.cardText, styles.tipText]}>
                  Answer the questions in one sitting. The quiz submits itself when the time limit or the
                  link closing time passes.
                </Text>
              </View>
              <View style={styles.tipRow}>
                <Ionicons name="checkmark-done-outline" size={16} color={colors.ember} style={styles.tipIcon} />
                <Text style={[ui.cardText, styles.tipText]}>
                  Your score and the correct answers show after you submit.
                </Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 48, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  loader: { marginVertical: 60 },
  emptyCard: { alignItems: 'center', paddingVertical: 26, gap: 8 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  hero: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    padding: 18,
    gap: 8,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    right: -80,
    top: -80,
    backgroundColor: 'rgba(255,138,31,0.16)',
  },
  heroIconWrap: { marginBottom: 2 },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    color: colors.ember,
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  heroTitle: { color: colors.text, fontSize: 25, fontWeight: '800', letterSpacing: -0.5, lineHeight: 31 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(19,11,43,0.65)',
    borderColor: 'rgba(167,139,250,0.35)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroPillText: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
  windowRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(167,139,250,0.2)',
  },
  windowText: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '600', flex: 1, lineHeight: 16 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '600' },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(255,138,31,0.10)',
    borderColor: 'rgba(255,138,31,0.4)',
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  limitCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderColor: 'rgba(255,138,31,0.4)' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  tipIcon: { marginTop: 2 },
  tipText: { flex: 1 },
  payCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    padding: 16,
    gap: 10,
  },
  payHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: 'rgba(255,200,61,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payPrice: { color: colors.text, fontSize: 22, fontWeight: '800', marginTop: 1 },
});
