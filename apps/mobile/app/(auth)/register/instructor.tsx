import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../../components/brand';
import { ErrorNote, Field, InfoNote, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

/** Instructor Registration (page 11). */
export default function InstructorRegisterScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [expertise, setExpertise] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showNote, setShowNote] = useState(false);

  function submit(): void {
    setError(null);
    if (!fullName.trim() || !email.trim() || !password) {
      setError('Fill in your name, email and password.');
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
    setShowNote(true);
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
            <Text style={styles.title}>
              Instructor{'\n'}
              <Text style={styles.accent}>Registration</Text>
            </Text>
            <Text style={ui.subheading}>Share your knowledge, teach learners and earn from your expertise.</Text>
          </View>

          <ErrorNote message={error} />
          <View style={styles.form}>
            <Field label="Full Name" icon="person-outline" value={fullName} onChangeText={setFullName} placeholder="Your full name" />
            <Field
              label="Email Address"
              icon="mail-outline"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
            />
            <Field label="Phone Number" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+234 800 000 0000" />
            <Field label="Professional Title" icon="briefcase-outline" value={title} onChangeText={setTitle} placeholder="e.g. Senior Product Designer" />
            <Field label="Areas of Expertise" icon="school-outline" value={expertise} onChangeText={setExpertise} placeholder="e.g. UI/UX Design, Web Development" />
            <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 8 characters with a letter and a number" />
            <Field label="Confirm Password" icon="lock-closed-outline" value={confirm} onChangeText={setConfirm} secureTextEntry placeholder="Repeat your password" />
          </View>

          <PrimaryButton title="Create Instructor Account" icon="person-add-outline" onPress={submit} />

          {showNote ? (
            <InfoNote
              tone="warn"
              text="Instructor sign-up is not open on the server yet. Create a learner account now, then apply to teach from your profile once you are signed in."
            />
          ) : null}
          <PrimaryButton title="Create a Learner Account Instead" variant="secondary" onPress={() => router.push('/register')} />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/login')} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.footerLink}>Log In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 22, paddingBottom: 40, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  hero: { gap: 6 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', lineHeight: 36, letterSpacing: -0.7 },
  accent: { color: colors.ember },
  form: { gap: 12 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' },
  footerText: { color: colors.textSecondary, fontSize: 14 },
  footerLink: { color: colors.ember, fontSize: 14, fontWeight: '800' },
});
