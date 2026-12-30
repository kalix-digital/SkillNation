import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    setError(null);
    setFieldErrors({});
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
        <ScrollView contentContainerStyle={ui.content}>
          <View style={styles.brand}>
            <Text style={styles.logo}>ednori</Text>
          </View>
          <View style={ui.card}>
            <Text style={ui.cardTitle}>Check your email</Text>
            <Text style={ui.cardText}>
              We sent a verification link to {email.trim()}. Open the link, then come back and sign in.
            </Text>
          </View>
          <PrimaryButton title="Back to sign in" onPress={() => router.replace('/login')} />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Text style={styles.logo}>ednori</Text>
            <Text style={ui.subheading}>Create your learner account.</Text>
          </View>

          <ErrorNote message={error} />
          <Field
            label="Name"
            value={displayName}
            onChangeText={setDisplayName}
            autoComplete="name"
            placeholder="Your name"
          />
          {fieldErrors.displayName ? <Text style={styles.fieldError}>{fieldErrors.displayName}</Text> : null}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
          />
          {fieldErrors.email ? <Text style={styles.fieldError}>{fieldErrors.email}</Text> : null}
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            placeholder="At least 8 characters with a letter and a number"
          />
          {fieldErrors.password ? <Text style={styles.fieldError}>{fieldErrors.password}</Text> : null}
          <PrimaryButton title="Create account" onPress={submit} loading={busy} />

          <Link href="/login" style={ui.link}>
            Already have an account? Sign in
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  brand: { gap: 6, marginTop: 24, marginBottom: 8 },
  logo: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  fieldError: { color: colors.danger, fontSize: 12, marginTop: -8 },
});
