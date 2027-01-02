import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlowBackdrop, Logo, type IconName } from '../components/brand';
import { PrimaryButton, Screen } from '../components/ui';
import { colors, gradients } from '../lib/theme';
import { setOnboarded } from '../lib/preferences';

type Slide = {
  icon: IconName;
  title: string;
  text: string;
  colors: [string, string];
};

const SLIDES: Slide[] = [
  {
    icon: 'compass-outline',
    title: 'Discover Courses',
    text: 'Explore expert-led courses across technology, business, design and more — all in one place.',
    colors: ['#7C3AED', '#2563EB'],
  },
  {
    icon: 'school-outline',
    title: 'Learn from Experts',
    text: 'Watch video lessons, read clear notes and learn at your own pace from skilled instructors.',
    colors: ['#F472B6', '#7C3AED'],
  },
  {
    icon: 'stats-chart-outline',
    title: 'Track Your Progress',
    text: 'Follow every lesson, pick up where you stopped and see how far you have come.',
    colors: ['#22D3EE', '#4F46E5'],
  },
  {
    icon: 'ribbon-outline',
    title: 'Earn Certificates',
    text: 'Complete your courses and collect certificates to share with employers and friends.',
    colors: ['#FBBF24', '#EA580C'],
  },
];

const FEATURES: { icon: IconName; label: string; tint: string }[] = [
  { icon: 'compass-outline', label: 'Discover Courses', tint: '#8B5CF6' },
  { icon: 'school-outline', label: 'Learn from Experts', tint: '#F472B6' },
  { icon: 'stats-chart-outline', label: 'Track Your Progress', tint: '#22D3EE' },
  { icon: 'ribbon-outline', label: 'Earn Certificates', tint: '#FBBF24' },
];

/** Welcome and onboarding screens (mockup pages 02–07). First launch only. */
export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);

  async function finish(path: '/login' | '/register'): Promise<void> {
    await setOnboarded();
    router.replace(path);
  }

  async function skip(): Promise<void> {
    await setOnboarded();
    router.replace('/login');
  }

  if (step === 0) {
    return (
      <View style={styles.root}>
        <GlowBackdrop />
        <Screen>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.topRow}>
              <Logo size="md" />
              <Pressable onPress={() => void skip()} accessibilityRole="button" hitSlop={10}>
                <Text style={styles.skip}>Skip</Text>
              </Pressable>
            </View>

            <View style={styles.hero}>
              <LinearGradient colors={['#3A1E8C', '#1E1048']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
                <LinearGradient colors={gradients.purple} style={styles.heroOrb}>
                  <Ionicons name="sparkles" size={42} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.heroTitle}>
                  Your Learning{'\n'}Journey <Text style={styles.heroAccent}>Awaits!</Text>
                </Text>
                <Text style={styles.heroText}>
                  Master new skills with expert-led courses, anytime and anywhere.
                </Text>
              </LinearGradient>
            </View>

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
              <PrimaryButton title="Get Started" icon="arrow-forward" onPress={() => setStep(1)} />
              <PrimaryButton title="I already have an account" variant="secondary" onPress={() => void finish('/login')} />
            </View>
          </ScrollView>
        </Screen>
      </View>
    );
  }

  const slide = SLIDES[step - 1]!;
  const isLast = step === SLIDES.length;

  return (
    <View style={styles.root}>
      <GlowBackdrop />
      <Screen>
        <View style={styles.slideWrap}>
          <View style={styles.topRow}>
            <Logo size="sm" />
            <Pressable onPress={() => void skip()} accessibilityRole="button" hitSlop={10}>
              <Text style={styles.skip}>Skip</Text>
            </Pressable>
          </View>

          <View style={styles.slideBody}>
            <LinearGradient
              colors={slide.colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.slideArt}
            >
              <View style={styles.slideArtRing} />
              <Ionicons name={slide.icon} size={92} color="#FFFFFF" />
            </LinearGradient>

            <Text style={styles.stepLabel}>
              Step {step} of {SLIDES.length}
            </Text>
            <Text style={styles.slideTitle}>{slide.title}</Text>
            <Text style={styles.slideText}>{slide.text}</Text>
          </View>

          <View style={styles.bottom}>
            <View style={styles.dots}>
              {SLIDES.map((item, index) => (
                <View key={item.title} style={[styles.dot, index + 1 === step ? styles.dotActive : null]} />
              ))}
            </View>

            <PrimaryButton
              title={isLast ? 'Get Started' : 'Next'}
              icon={isLast ? 'rocket-outline' : 'arrow-forward'}
              onPress={() => {
                if (isLast) void finish('/register');
                else setStep(step + 1);
              }}
            />
            {step > 1 ? (
              <Pressable onPress={() => setStep(step - 1)} accessibilityRole="button" style={styles.backLink}>
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 36, gap: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  skip: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  hero: { marginTop: 4 },
  heroCard: {
    borderRadius: 28,
    padding: 24,
    gap: 14,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#4C2C9E',
    overflow: 'hidden',
  },
  heroOrb: {
    width: 78,
    height: 78,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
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
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: { color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 },
  actions: { gap: 10, marginTop: 2 },
  slideWrap: { flex: 1, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 28 },
  slideBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  slideArt: {
    width: 230,
    height: 230,
    borderRadius: 115,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowColor: '#A855F7',
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  slideArtRing: {
    position: 'absolute',
    width: 270,
    height: 270,
    borderRadius: 135,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.35)',
  },
  stepLabel: { color: colors.violet, fontSize: 12.5, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  slideTitle: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6 },
  slideText: { color: colors.textSecondary, fontSize: 15, lineHeight: 23, textAlign: 'center', paddingHorizontal: 6 },
  bottom: { gap: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.overlay },
  dotActive: { width: 26, backgroundColor: colors.ember },
  backLink: { alignItems: 'center', paddingVertical: 8 },
  backText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
});
