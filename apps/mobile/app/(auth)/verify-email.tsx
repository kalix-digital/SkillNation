import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../components/brand';
import { ErrorNote, Field, InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { ApiError, resendVerification, verifyEmail } from '../../lib/api';
import { colors } from '../../lib/theme';

function tokenFrom(value: string): string {
  const text = value.trim();
  if (!text) return '';
  const match = /[?&#](?:token_hash|tokenHash)=([^&#\s]+)/.exec(text);
  if (match?.[1]) return decodeURIComponent(match[1]);
  return text;
}

/** Email verification (page 14): check your inbox, resend the mail, or verify with the link token. */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; sent?: string; token_hash?: string; tokenHash?: string }>();
  const email = (params.email ?? '').trim();
  const presetToken = params.token_hash ?? params.tokenHash ?? '';
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifying, setVerifying] = useState(Boolean(presetToken));

  useEffect(() => {
    if (!presetToken) return;
    let active = true;
    (async () => {
      try {
        await verifyEmail(presetToken);
        if (!active) return;
        router.replace('/registration-success');
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.message : 'Cannot verify this email link.');
      } finally {
        if (active) setVerifying(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [presetToken, router]);

  async function resend(): Promise<void> {
    setError(null);
    setInfo(null);
    if (!email.includes('@')) {
      setError('Enter the email address you registered with.');
      return;
    }
    setResending(true);
    try {
      await resendVerification(email);
      setInfo('If the account still needs verification, a new link is on its way.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot resend the email. Try again later.');
    } finally {
      setResending(false);
    }
  }

  async function submitToken(): Promise<void> {
    setError(null);
    const token = tokenFrom(link);
    if (token.length < 10) {
      setError('Paste the full verification link from your email.');
      return;
    }
    setBusy(true);
    try {
      await verifyEmail(token);
      router.replace('/registration-success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot verify this email link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <RoundButton icon="arrow-back" label="Go back" onPress={() => router.back()} />
            <Logo size="sm" />
            <View style={{ width: 42 }} />
          </View>

          <View style={styles.hero}>
            <View style={styles.iconCircle}>
              <Ionicons name="mail-unread-outline" size={34} color={colors.ember} />
            </View>
            <Text style={[ui.heading, styles.center]}>Verify Your Email</Text>
            <Text style={[ui.subheading, styles.center]}>
              {email ? `We sent a verification link to ${email}.` : 'Open the verification link we sent to your email.'}
            </Text>
          </View>

          {verifying ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : (
            <>
              <ErrorNote message={error} />
              <InfoNote text="Open the link on this phone and ednori verifies the address, then asks you to sign in." />
              {email ? (
                <PrimaryButton
                  title="Resend Email"
                  icon="paper-plane-outline"
                  variant="secondary"
                  onPress={() => void resend()}
                  loading={resending}
                />
              ) : null}
              {info ? <InfoNote text={info} tone="success" /> : null}
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Verified on another device?</Text>
                <Text style={ui.cardText}>Paste the link from the email here to verify this account.</Text>
                <Field
                  label="Verification link"
                  value={link}
                  onChangeText={setLink}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://…/verify?token_hash=…"
                />
                <PrimaryButton title="Verify Email" icon="checkmark-outline" onPress={() => void submitToken()} loading={busy} />
              </View>
              <PrimaryButton title="Back to Sign In" variant="secondary" onPress={() => router.replace('/login')} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 22, paddingBottom: 40, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  hero: { alignItems: 'center', gap: 10, marginTop: 6 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,138,31,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,138,31,0.35)',
  },
  center: { textAlign: 'center' },
  loader: { marginVertical: 30 },
});
