import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../components/brand';
import { ErrorNote, Field, InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

/** Phone Verification (page 15). The server has no phone route yet; the screen says so plainly. */
export default function VerifyPhoneScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  function send(): void {
    setError(null);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) {
      setError('Enter a valid phone number.');
      return;
    }
    router.push({ pathname: '/verify-otp', params: { phone: `+234${digits}` } });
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
              <Ionicons name="phone-portrait-outline" size={34} color={colors.ember} />
            </View>
            <Text style={[ui.heading, styles.center]}>Verify Your Phone</Text>
            <Text style={[ui.subheading, styles.center]}>
              Add your phone number to keep your account safe and get learning reminders.
            </Text>
          </View>

          <InfoNote
            tone="warn"
            text="Phone verification is not connected to the server yet. No SMS is sent and no code is checked; this screen is ready for review."
          />
          <ErrorNote message={error} />
          <Field
            label="Phone Number"
            icon="call-outline"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+234 800 000 0000"
          />
          <PrimaryButton title="Send Code" icon="paper-plane-outline" onPress={send} />
          <PrimaryButton title="Skip for Now" variant="secondary" onPress={() => router.push('/complete-profile')} />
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
});
