import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../components/brand';
import { PrimaryButton, Screen, styles as ui } from '../components/ui';
import { colors, gradients } from '../lib/theme';

const POINTS: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; tint: string }[] = [
  { icon: 'play-circle-outline', label: 'Expert-led courses', tint: '#8B5CF6' },
  { icon: 'ribbon-outline', label: 'Certificates', tint: '#FBBF24' },
  { icon: 'people-outline', label: 'Learn at your pace', tint: '#F472B6' },
];

/** Get Started screen (page 07): the last onboarding step before choosing an account type. */
export default function GetStartedScreen() {
  const router = useRouter();
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Logo size="md" />
        </View>

        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.orb}>
            <Ionicons name="school" size={34} color="#FFFFFF" />
          </View>
          <Text style={styles.title}>
            Your Learning{'\n'}Journey <Text style={styles.accent}>Awaits!</Text>
          </Text>
          <Text style={ui.subheading}>
            Join ednori today and unlock endless learning opportunities to build a better future.
          </Text>
          <View style={styles.points}>
            {POINTS.map((point) => (
              <View key={point.label} style={styles.point}>
                <Ionicons name={point.icon} size={16} color={point.tint} />
                <Text style={styles.pointText}>{point.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        <View style={styles.actions}>
          <PrimaryButton title="Get Started" icon="arrow-forward" onPress={() => router.push('/account-type')} />
          <PrimaryButton title="Login to Your Account" variant="secondary" onPress={() => router.replace('/login')} />
        </View>

        <View style={styles.dots}>
          {[0, 1, 2, 3, 4].map((dot) => (
            <View key={dot} style={[styles.dot, dot === 4 ? styles.dotActive : null]} />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, paddingBottom: 40, gap: 20, flexGrow: 1 },
  topRow: { alignItems: 'center', marginTop: 6 },
  hero: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    padding: 22,
    gap: 12,
    overflow: 'hidden',
  },
  orb: {
    width: 70,
    height: 70,
    borderRadius: 22,
    backgroundColor: 'rgba(124,58,237,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', lineHeight: 38, letterSpacing: -0.8 },
  accent: { color: colors.ember },
  points: { gap: 8, marginTop: 6 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pointText: { color: colors.text, fontSize: 13.5, fontWeight: '700' },
  actions: { gap: 10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.overlay },
  dotActive: { width: 26, backgroundColor: colors.ember },
});
