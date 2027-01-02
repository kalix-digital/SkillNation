import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Logo, RoundButton } from '../../components/brand';
import { ErrorNote, InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

/** OTP Verification (page 16). No SMS gateway is connected yet, so the code is checked locally only. */
export default function VerifyOtpScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  function verify(): void {
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit code.');
      return;
    }
    router.push('/complete-profile');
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
              <Ionicons name="keypad-outline" size={34} color={colors.ember} />
            </View>
            <Text style={[ui.heading, styles.center]}>Enter the Code</Text>
            <Text style={[ui.subheading, styles.center]}>
              {phone ? `We would send a 6-digit code to ${phone}.` : 'Enter the 6-digit code we sent to your phone.'}
            </Text>
          </View>

          <InfoNote
            tone="warn"
            text="No SMS is sent yet. Any 6 digits move forward for this design review."
          />
          <ErrorNote message={error} />
          <View style={styles.codeWrap}>
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <View key={index} style={[styles.codeBox, code[index] ? styles.codeBoxFilled : null]}>
                <Text style={styles.codeText}>{code[index] ?? ''}</Text>
              </View>
            ))}
            <TextInput
              value={code}
              onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              style={styles.codeInput}
              accessibilityLabel="6-digit verification code"
              autoFocus
            />
          </View>
          <PrimaryButton title="Verify Code" icon="checkmark-outline" onPress={verify} />
          <Pressable
            onPress={() => {
              setCode('');
              setResent(true);
              setError(null);
            }}
            accessibilityRole="button"
            hitSlop={8}
            style={undefined}
          >
            <Text style={styles.resend}>{resent ? 'Code request noted again (no SMS sent)' : 'Resend Code'}</Text>
          </Pressable>
          <PrimaryButton title="Skip for Now" variant="secondary" onPress={() => router.push('/complete-profile')} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 22, paddingBottom: 40, gap: 14 },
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
  codeWrap: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  codeBox: {
    width: 48,
    height: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBoxFilled: { borderColor: colors.violet, backgroundColor: 'rgba(124,58,237,0.2)' },
  codeText: { color: colors.text, fontSize: 22, fontWeight: '800' },
  codeInput: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, color: 'transparent' },
  resend: { color: colors.ember, fontSize: 14, fontWeight: '800' },
});
