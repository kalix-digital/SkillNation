import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../../components/brand';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { ApiError, forgotPassword } from '../../lib/api';
import { colors } from '../../lib/theme';

/** Forgot password screen (mockup page 12). Calls the neutral reset route (SN-API-006). */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot send the reset link. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Pressable onPress={() => router.replace('/login')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to sign in">
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </Pressable>
            <Logo size="sm" />
            <View style={styles.spacer} />
          </View>

          {sent ? (
            <>
              <View style={styles.iconCircle}>
                <Ionicons name="mail-open-outline" size={34} color={colors.ember} />
              </View>
              <Text style={ui.heading}>Check your email</Text>
              <Text style={ui.subheading}>
                If an account exists for {email.trim()}, a password reset link is on its way.
              </Text>
              <PrimaryButton title="Back to Sign In" onPress={() => router.replace('/login')} />
            </>
          ) : (
            <>
              <Text style={ui.heading}>Forgot Password?</Text>
              <Text style={ui.subheading}>
                Enter your email address and we will send you a link to reset your password.
              </Text>
              <ErrorNote message={error} />
              <Field
                label="Email Address"
                icon="mail-outline"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="you@example.com"
                onSubmitEditing={submit}
              />
              <PrimaryButton title="Send Reset Link" icon="paper-plane-outline" onPress={submit} loading={busy} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 24, paddingBottom: 40, gap: 16, flexGrow: 1, justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  spacer: { width: 24 },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,138,31,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,138,31,0.35)',
  },
});
