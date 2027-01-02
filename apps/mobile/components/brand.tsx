import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, gradients } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * The ednori logo, copied from the web (`components/marketing/brand.tsx`): the book-play mark
 * (open book with a play triangle cut out, violet to pink to orange gradient) and the lowercase
 * `ednori` wordmark with an orange `i`. The mark is rendered from the same SVG paths into
 * `assets/logo-mark.png`, so mobile, web and the store listing show the same logo.
 */
export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'sm' ? 26 : size === 'lg' ? 72 : 36;
  const label = size === 'sm' ? 19 : size === 'lg' ? 46 : 27;
  return (
    <View style={styles.logoRow} accessibilityLabel="ednori">
      <Image
        source={require('../assets/logo-mark.png')}
        style={{ width: box, height: box }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.logoText, { fontSize: label }]}>
        ednor<Text style={styles.logoAccent}>i</Text>
      </Text>
    </View>
  );
}

/** Decorative purple and orange glow shapes behind every screen. */
export function GlowBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['rgba(124,58,237,0.38)', 'rgba(124,58,237,0)']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.glow, { top: -170, right: -130, width: 380, height: 380 }]}
      />
      <LinearGradient
        colors={['rgba(236,72,153,0.20)', 'rgba(236,72,153,0)']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.glow, { top: -90, left: -150, width: 330, height: 330 }]}
      />
      <LinearGradient
        colors={['rgba(255,138,31,0.14)', 'rgba(255,138,31,0)']}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={[styles.glow, { bottom: -190, left: -120, width: 360, height: 360 }]}
      />
    </View>
  );
}

/** Round icon button used for back and header actions. */
export function RoundButton({
  icon,
  onPress,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.roundWrap, pressed ? { opacity: 0.75 } : null]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoText: { color: colors.text, fontWeight: '800', letterSpacing: -0.8 },
  logoAccent: { color: '#FF8A1E' },
  glow: { position: 'absolute', borderRadius: 999 },
  roundWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(19,11,43,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
