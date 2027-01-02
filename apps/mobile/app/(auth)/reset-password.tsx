import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../components/brand';
import { ErrorNote, Field, InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { ApiError, resetPassword } from '../../lib/api';
import { colors } from '../../lib/theme';

/** Reset Password (page 13): new password from the email recovery link. Calls SN-API-007. */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token_hash?: string; tokenHash?: string }>();
  const [token, setToken] = useState(params.token_hash ?? params.tokenHash ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(): Promise<void> {
    setError(null);
    if (token.trim().length < 10) {
      setError('Paste the reset link from your email.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Use at least 8 characters with a letter and a number.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(token.trim(), password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot reset your password. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <RoundButton icon="arrow-back" label="Go back" onPress={() => router.replace('/login')} />
            <Logo size="sm" />
            <View style={{ width: 42 }} />
          </View>

          {done ? (
            <>
              <View style={styles.iconCircle}>
                <Ionicons name="checkmark-circle-outline" size={36} color={colors.success} />
              </View>
              <Text style={ui.heading}>Password Updated</Text>
              <Text style={ui.subheading}>Your password has changed. Sign in with your new password.</Text>
              <PrimaryButton title="Go to Sign In" icon="arrow-forward" onPress={() => router.replace('/login')} />
            </>
          ) : (
            <>
              <Text style={ui.heading}>Reset Password</Text>
              <Text style={ui.subheading}>Choose a new password for your ednori account.</Text>
              <ErrorNote message={error} />
              {!params.token_hash && !params.tokenHash ? (
                <Field
                  label="Reset link from your email"
                  value={token}
                  onChangeText={setToken}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://…/reset-password?token_hash=…"
                />
              ) : null}
              <Field
                label="New Password"
                icon="lock-closed-outline"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!show}
                placeholder="At least 8 characters with a letter and a number"
                right={
                  <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Toggle password visibility">
                    <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.textMuted} />
                  </Pressable>
                }
              />
              <Field
                label="Confirm Password"
                icon="lock-closed-outline"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!show}
                placeholder="Repeat the new password"
              />
              <InfoNote text="Resetting the password signs in on the web session. In the app, sign in with the new password after the reset." />
              <PrimaryButton title="Reset Password" icon="key-outline" onPress={() => void submit()} loading={busy} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 22, paddingBottom: 40, gap: 16, flexGrow: 1, justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.35)',
  },
});
