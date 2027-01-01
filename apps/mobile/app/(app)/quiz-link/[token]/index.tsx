import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiError, apiBaseUrl, getQuizLink, startQuizLinkAttempt, verifyQuizLinkCode } from '../../../../lib/api';
import type { StudentQuizLink } from '../../../../lib/types';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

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
      ? `${link.currency} ${(link.priceMinor! / 100).toLocaleString()}`
      : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Text style={ui.link}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try again" variant="secondary" onPress={() => void load()} />
          </>
        ) : !link ? (
          <View style={ui.card}>
            <Text style={ui.cardTitle}>This quiz link is not available</Text>
            <Text style={ui.cardText}>
              The link was revoked, the quiz is not published, or the address is not correct. Ask the
              instructor for a current link.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.header}>
              <Text style={styles.kicker}>Online quiz</Text>
              <Text style={ui.heading}>{link.title}</Text>
              <Text style={ui.meta}>
                Pass mark {link.passPercent}% · {link.questionCount} questions
                {link.timeLimitMinutes ? ` · ${link.timeLimitMinutes} min` : ' · no time limit'}
                {attemptsLimit !== null ? ` · ${attemptsLimit} attempts` : ''}
              </Text>
              <Text style={ui.meta}>
                {link.opensAt ? `Opens ${new Date(link.opensAt).toLocaleString()}` : 'No opening time'} ·{' '}
                {link.closesAt ? `Closes ${new Date(link.closesAt).toLocaleString()}` : 'No closing time'}
              </Text>
            </View>

            <View style={ui.card}>
              <Text style={ui.cardTitle}>
                Best score: {link.bestPercent === null ? '—' : `${link.bestPercent}%`}
              </Text>
              <Text style={ui.cardText}>
                Attempts used: {link.attemptsUsed}
                {attemptsLimit !== null ? ` of ${attemptsLimit}` : ''} ·{' '}
                {link.passed ? 'Passed' : link.attemptsUsed > 0 ? 'Not passed yet' : 'Not attempted'}
              </Text>
            </View>

            {windowText(link) ? (
              <View style={ui.card}>
                <Text style={ui.cardText}>{windowText(link)}</Text>
              </View>
            ) : (
              <>
                <ErrorNote message={actionError} />

                {needsCode ? (
                  <>
                    <Field
                      label="Access code"
                      value={code}
                      onChangeText={setCode}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={32}
                      placeholder="Enter the access code"
                    />
                    <PrimaryButton
                      title={busy ? 'Checking…' : 'Enter code'}
                      onPress={() => void verify()}
                      loading={busy}
                    />
                  </>
                ) : needsPayment ? (
                  <View style={ui.card}>
                    <Text style={ui.cardTitle}>Payment required{priceLabel ? ` · ${priceLabel}` : ''}</Text>
                    <Text style={ui.cardText}>
                      Complete the payment on the ednori website with the same account, then come back
                      here to start the quiz.
                    </Text>
                    <PrimaryButton
                      title="Open quiz link on the website"
                      onPress={() => void Linking.openURL(`${apiBaseUrl()}/quiz/${token ?? ''}`)}
                    />
                    <PrimaryButton title="Payment done, refresh" variant="secondary" onPress={() => void load()} />
                  </View>
                ) : link.inProgressAttemptId ? (
                  <PrimaryButton title="Resume quiz" onPress={() => void start()} loading={busy} />
                ) : attemptsLeft !== null && attemptsLeft <= 0 ? (
                  <View style={ui.card}>
                    <Text style={ui.cardText}>You have used all attempts for this quiz.</Text>
                  </View>
                ) : (
                  <PrimaryButton
                    title={link.passed ? 'Take quiz again' : 'Start quiz'}
                    onPress={() => void start()}
                    loading={busy}
                  />
                )}
              </>
            )}

            <View style={ui.card}>
              <Text style={ui.cardTitle}>Before you start</Text>
              <Text style={ui.cardText}>
                • Answer the questions in one sitting. The quiz submits itself when the time limit or the
                link closing time passes.
              </Text>
              <Text style={ui.cardText}>• Your score and the correct answers show after you submit.</Text>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginTop: 4 },
  kicker: { color: colors.violet, fontSize: 13, fontWeight: '700' },
  loader: { marginVertical: 40 },
});
