import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/ui';
import { useAuth } from '../lib/auth';
import { isOnboarded } from '../lib/preferences';

const SPLASH_MS = 1400;

/** Splash screen (mockup page 01): brand mark, tagline, then the first route. */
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
    return <Redirect href={session ? '/dashboard' : onboarded ? '/login' : '/onboarding'} />;
  }

  return (
    <Screen>
      <View style={styles.center}>
        <Animated.View style={[styles.brandBlock, { opacity: fade, transform: [{ translateY: rise }] }]}>
          <LinearGradient
            colors={['#A855F7', '#6D28D9', '#FF8A1F']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.mark}
          >
            <Ionicons name="play" size={46} color="#FFFFFF" />
          </LinearGradient>
          <Text style={styles.wordmark}>
            ednor<Text style={styles.accent}>i</Text>
          </Text>
          <Text style={styles.tagline}>Learn. Practice. Grow.</Text>
        </Animated.View>

        <Animated.Text style={[styles.footer, { opacity: fade }]}>
          Your learning journey starts here
        </Animated.Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  brandBlock: { alignItems: 'center', gap: 18 },
  mark: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A855F7',
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  wordmark: { color: '#FFFFFF', fontSize: 46, fontWeight: '800', letterSpacing: -1.6 },
  accent: { color: '#FF8A1F' },
  tagline: { color: '#C3B8DE', fontSize: 15, fontWeight: '600', letterSpacing: 1.2 },
  footer: { position: 'absolute', bottom: 52, color: '#9086AE', fontSize: 12.5, letterSpacing: 0.4 },
});
