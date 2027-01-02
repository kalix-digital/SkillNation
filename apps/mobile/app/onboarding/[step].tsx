import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton, type IconName } from '../../components/brand';
import { PrimaryButton, Screen } from '../../components/ui';
import { setOnboarded } from '../../lib/preferences';
import { colors } from '../../lib/theme';

type Slide = { icon: IconName; title: string; text: string; colors: [string, string] };

const SLIDES: Slide[] = [
  {
    icon: 'compass-outline',
    title: 'Discover Courses',
    text: 'Explore a wide range of expert-led courses in different skills and subject areas.',
    colors: ['#7C3AED', '#2563EB'],
  },
  {
    icon: 'school-outline',
    title: 'Learn from Experts',
    text: 'Get guidance from industry experts, experienced instructors and thought leaders.',
    colors: ['#F472B6', '#7C3AED'],
  },
  {
    icon: 'stats-chart-outline',
    title: 'Track Your Progress',
    text: 'Monitor your learning journey, track achievements and reach your goals.',
    colors: ['#22D3EE', '#4F46E5'],
  },
  {
    icon: 'ribbon-outline',
    title: 'Earn Certificates',
    text: 'Complete courses and get recognized with professional certificates.',
    colors: ['#FBBF24', '#EA580C'],
  },
];

/** Onboarding slides 03–06. Each slide has its own route: /onboarding/1 to /onboarding/4. */
export default function OnboardingSlideScreen() {
  const router = useRouter();
  const { step } = useLocalSearchParams<{ step: string }>();
  const index = Math.min(SLIDES.length, Math.max(1, Number(step) || 1));
  const slide = SLIDES[index - 1]!;
  const isLast = index === SLIDES.length;

  async function skip(): Promise<void> {
    await setOnboarded();
    router.replace('/login');
  }

  return (
    <Screen>
      <View style={styles.wrap}>
        <View style={styles.topRow}>
          <Logo size="sm" />
          <Pressable onPress={() => void skip()} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          <LinearGradient colors={slide.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.art}>
            <View style={styles.artRing} />
            <Ionicons name={slide.icon} size={92} color="#FFFFFF" />
          </LinearGradient>
          <Text style={styles.stepLabel}>
            Step {index} of {SLIDES.length}
          </Text>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.text}>{slide.text}</Text>
        </View>

        <View style={styles.bottom}>
          <View style={styles.dots}>
            {SLIDES.map((item, i) => (
              <View key={item.title} style={[styles.dot, i + 1 === index ? styles.dotActive : null]} />
            ))}
          </View>
          <PrimaryButton
            title={isLast ? 'Get Started' : 'Next'}
            icon={isLast ? 'rocket-outline' : 'arrow-forward'}
            onPress={() => (isLast ? router.push('/get-started') : router.push(`/onboarding/${index + 1}`))}
          />
          <View style={styles.backRow}>
            <RoundButton
              icon="arrow-back"
              label="Previous slide"
              onPress={() => (index > 1 ? router.replace(`/onboarding/${index - 1}`) : router.replace('/welcome'))}
            />
            <Pressable onPress={() => void skip()} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.backText}>Login to Your Account</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  skip: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  art: {
    width: 230,
    height: 230,
    borderRadius: 115,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  artRing: {
    position: 'absolute',
    width: 270,
    height: 270,
    borderRadius: 135,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.35)',
  },
  stepLabel: { color: colors.violet, fontSize: 12.5, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 29, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6 },
  text: { color: colors.textSecondary, fontSize: 15, lineHeight: 23, textAlign: 'center', paddingHorizontal: 6 },
  bottom: { gap: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.overlay },
  dotActive: { width: 26, backgroundColor: colors.ember },
  backRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  backText: { color: colors.ember, fontSize: 13.5, fontWeight: '800' },
});
