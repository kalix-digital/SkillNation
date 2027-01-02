import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Logo } from '../../components/brand';
import { InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { colors, gradients } from '../../lib/theme';

/** Registration Successful (page 19). */
export default function RegistrationSuccessScreen() {
  const router = useRouter();
  const { session } = useAuth();
  return (
    <Screen>
      <View style={styles.wrap}>
        <Logo size="md" />
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <LinearGradient colors={gradients.success} style={styles.icon}>
            <Ionicons name="checkmark" size={46} color="#052E1F" />
          </LinearGradient>
          <Text style={styles.title}>You&apos;re All Set!</Text>
          <Text style={[ui.subheading, styles.center]}>
            Your email is verified. Complete your profile to get the best learning experience.
          </Text>
        </LinearGradient>

        <InfoNote text="If you are not signed in on this phone yet, sign in after completing your profile." />
        <View style={styles.actions}>
          <PrimaryButton
            title="Complete Your Profile"
            icon="arrow-forward"
            onPress={() => router.replace(session ? '/complete-profile' : '/login')}
          />
          <PrimaryButton title="Go to Login" variant="secondary" onPress={() => router.replace('/login')} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 24, gap: 18, justifyContent: 'center', alignItems: 'stretch' },
  hero: { borderRadius: 28, borderWidth: 1, borderColor: '#4B2CA3', padding: 24, alignItems: 'center', gap: 12 },
  icon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  center: { textAlign: 'center' },
  actions: { gap: 10 },
});
