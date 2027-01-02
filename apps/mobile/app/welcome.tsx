import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../components/brand';
import { PrimaryButton, Screen, styles as ui } from '../components/ui';
import { colors, gradients } from '../lib/theme';
import { setOnboarded } from '../lib/preferences';

const FEATURES: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; tint: string }[] = [
  { icon: 'compass-outline', label: 'Explore Courses', tint: '#8B5CF6' },
  { icon: 'school-outline', label: 'Learn from Experts', tint: '#F472B6' },
  { icon: 'stats-chart-outline', label: 'Track Progress', tint: '#22D3EE' },
  { icon: 'ribbon-outline', label: 'Earn Certificates', tint: '#FBBF24' },
];

/** Welcome screen (page 02): the first screen of the onboarding flow. */
export default function WelcomeScreen() {
  const router = useRouter();

  async function skip(): Promise<void> {
    await setOnboarded();
    router.replace('/login');
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Logo size="md" />
          <Pressable onPress={() => void skip()} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>

        <LinearGradient colors={['#3A1E8C', '#1E1048']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
          <LinearGradient colors={gradients.purple} style={styles.heroOrb}>
            <Ionicons name="sparkles" size={42} color="#FFFFFF" />
          </LinearGradient>
          <Text style={styles.heroTitle}>
            Welcome to{'\n'}ednor<Text style={styles.heroAccent}>i</Text>
          </Text>
          <Text style={styles.heroText}>Your Ultimate Learning Platform for Skills, Knowledge and Growth</Text>
        </LinearGradient>

        <View style={styles.featureGrid}>
          {FEATURES.map((feature) => (
            <View key={feature.label} style={styles.featureCard}>
              <View style={[styles.featureIcon, { backgroundColor: `${feature.tint}26`, borderColor: `${feature.tint}66` }]}>
                <Ionicons name={feature.icon} size={20} color={feature.tint} />
              </View>
              <Text style={styles.featureLabel}>{feature.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <PrimaryButton title="Get Started" icon="arrow-forward" onPress={() => router.push('/onboarding/1')} />
          <PrimaryButton title="Login to Your Account" variant="secondary" onPress={() => void skip()} />
        </View>

        <View style={styles.dots}>
          {[0, 1, 2, 3, 4].map((dot) => (
            <View key={dot} style={[styles.dot, dot === 0 ? styles.dotActive : null]} />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 36, gap: 18 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  skip: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  heroCard: {
    borderRadius: 28,
    padding: 24,
    gap: 13,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#4C2C9E',
    overflow: 'hidden',
  },
  heroOrb: { width: 78, height: 78, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  heroTitle: { color: colors.text, fontSize: 32, fontWeight: '800', lineHeight: 38, letterSpacing: -0.8 },
  heroAccent: { color: colors.ember },
  heroText: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featureCard: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
  },
  featureIcon: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  featureLabel: { color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 },
  actions: { gap: 10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.overlay },
  dotActive: { width: 26, backgroundColor: colors.ember },
});
