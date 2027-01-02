import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../../components/brand';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { colors } from '../../lib/theme';

/** Student registration screen (mockup page 10). */
export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    setError(null);
    setFieldErrors({});
    if (!displayName.trim() || !email.trim() || !password) {
      setError('Fill in your name, email and password.');
      return;
    }
    setBusy(true);
    try {
      await signUp(displayName.trim(), email.trim(), password);
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fields);
      } else {
        setError('Cannot create the account. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.sentContent}>
          <Logo size="md" />
          <View style={styles.sentCard}>
            <View style={styles.sentIcon}>
              <Ionicons name="mail-unread-outline" size={34} color={colors.ember} />
            </View>
            <Text style={[ui.heading, styles.centerText]}>Check your email</Text>
            <Text style={[ui.subheading, styles.centerText]}>
              We sent a verification link to {email.trim()}. Open the link, then come back and sign in.
            </Text>
          </View>
          <PrimaryButton title="Back to Sign In" icon="arrow-forward" onPress={() => router.replace('/login')} />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Logo size="md" />
          </View>

          <View style={styles.hero}>
            <Text style={ui.heading}>Create Account</Text>
            <Text style={ui.subheading}>Join ednori and start learning today.</Text>
          </View>

          <ErrorNote message={error} />
          <View style={styles.form}>
            <View>
              <Field
                label="Full Name"
                icon="person-outline"
                value={displayName}
                onChangeText={setDisplayName}
                autoComplete="name"
                placeholder="Your name"
              />
              {fieldErrors.displayName ? <Text style={styles.fieldError}>{fieldErrors.displayName}</Text> : null}
            </View>
            <View>
              <Field
                label="Email Address"
                icon="mail-outline"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="you@example.com"
              />
              {fieldErrors.email ? <Text style={styles.fieldError}>{fieldErrors.email}</Text> : null}
            </View>
            <View>
              <Field
                label="Password"
                icon="lock-closed-outline"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                placeholder="At least 8 characters with a letter and a number"
                right={
                  <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Toggle password visibility">
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.textMuted} />
                  </Pressable>
                }
              />
              {fieldErrors.password ? <Text style={styles.fieldError}>{fieldErrors.password}</Text> : null}
            </View>
          </View>

          <PrimaryButton title="Create Account" icon="person-add-outline" onPress={submit} loading={busy} />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/login')} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.footerLink}>Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 24, paddingBottom: 40, gap: 16 },
  topRow: { alignItems: 'center', marginTop: 6 },
  hero: { gap: 6 },
  form: { gap: 14 },
  fieldError: { color: colors.danger, fontSize: 12, marginTop: 6 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' },
  footerText: { color: colors.textSecondary, fontSize: 14 },
  footerLink: { color: colors.ember, fontSize: 14, fontWeight: '800' },
  sentContent: { padding: 24, gap: 22, flexGrow: 1, justifyContent: 'center' },
  sentCard: { alignItems: 'center', gap: 12, backgroundColor: colors.raised, borderColor: colors.lineSoft, borderWidth: 1, borderRadius: 24, padding: 24 },
  sentIcon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,138,31,0.12)', borderWidth: 1, borderColor: 'rgba(255,138,31,0.35)' },
  centerText: { textAlign: 'center' },
});
