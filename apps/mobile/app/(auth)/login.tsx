import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../../components/brand';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { colors } from '../../lib/theme';

/** Login screen (mockup page 09). */
export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot sign in. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <Logo size="md" />
          </View>

          <View style={styles.hero}>
            <Text style={ui.heading}>Welcome Back!</Text>
            <Text style={ui.subheading}>Sign in and continue your learning journey.</Text>
          </View>

          <ErrorNote message={error} />
          <View style={styles.form}>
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
            <Field
              label="Password"
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoComplete="password"
              placeholder="Your password"
              onSubmitEditing={submit}
              right={
                <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Toggle password visibility">
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.textMuted} />
                </Pressable>
              }
            />
            <Link href="/forgot-password" style={styles.forgot}>
              Forgot Password?
            </Link>
          </View>

          <PrimaryButton title="Sign In" icon="log-in-outline" onPress={submit} loading={busy} />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don&apos;t have an account? </Text>
            <Pressable onPress={() => router.push('/register')} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.footerLink}>Create Account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 24, paddingBottom: 40, gap: 18, flexGrow: 1, justifyContent: 'center' },
  topRow: { alignItems: 'center' },
  hero: { gap: 6, marginTop: 6 },
  form: { gap: 14 },
  forgot: { color: colors.ember, fontSize: 13.5, fontWeight: '700', textAlign: 'right', marginTop: -2 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 },
  footerText: { color: colors.textSecondary, fontSize: 14 },
  footerLink: { color: colors.ember, fontSize: 14, fontWeight: '800' },
});
