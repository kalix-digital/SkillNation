import { LinearGradient } from 'expo-linear-gradient';
import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../components/brand';
import { Screen } from '../components/ui';
import { useAuth } from '../lib/auth';
import { isOnboarded } from '../lib/preferences';
import { colors } from '../lib/theme';

const SPLASH_MS = 1400;

/** Splash screen (mockup page 01): the ednori book-play logo, wordmark, then the first route. */
export default function Index() {
  const { loading, session } = useAuth();
  const [minTimeDone, setMinTimeDone] = useState(false);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 650, useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(() => setMinTimeDone(true), SPLASH_MS);
    void isOnboarded().then(setOnboarded);
    return () => clearTimeout(timer);
  }, [fade, rise]);

  if (!loading && minTimeDone && onboarded !== null) {
    return <Redirect href={session ? '/dashboard' : onboarded ? '/login' : '/welcome'} />;
  }

  return (
    <Screen>
      <View style={styles.center}>
        <Animated.View style={[styles.brandBlock, { opacity: fade, transform: [{ translateY: rise }] }]}>
          <Logo size="lg" />
          <Text style={styles.tagline}>Learn Practical Skills and Grow Your Career</Text>
        </Animated.View>

        <Animated.View style={[styles.footer, { opacity: fade }]}>
          <View style={styles.spinnerTrack}>
            <LinearGradient colors={['#7C3AED', '#D9268F', '#FF8A1E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.spinnerDot} />
          </View>
          <Text style={styles.footerText}>Loading...</Text>
        </Animated.View>

        <LinearGradient
          colors={['rgba(124,58,237,0)', 'rgba(124,58,237,0.35)', 'rgba(255,138,31,0.28)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.wave}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  brandBlock: { alignItems: 'center', gap: 14 },
  tagline: { color: colors.textSecondary, fontSize: 15, fontWeight: '600', textAlign: 'center', maxWidth: 260, lineHeight: 22 },
  footer: { position: 'absolute', bottom: 64, alignItems: 'center', gap: 12 },
  spinnerTrack: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinnerDot: { width: 14, height: 14, borderRadius: 7 },
  footerText: { color: colors.textMuted, fontSize: 13.5, fontWeight: '600' },
  wave: { position: 'absolute', left: -60, right: -60, bottom: -130, height: 230, borderRadius: 999, opacity: 0.6 },
});
