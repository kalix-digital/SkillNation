import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, paletteFor } from '../lib/theme';

/**
 * Course artwork used in place of a cover image: a stable gradient from the title,
 * an icon and an optional corner badge. Keeps cards lively without external assets.
 */
export function CourseArt({
  title,
  badge,
  badgeTone = 'purple',
  height = 96,
  icon = 'play',
  style,
}: {
  title: string;
  badge?: string;
  badgeTone?: 'purple' | 'green' | 'orange';
  height?: number;
  icon?: ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
}) {
  const gradient = paletteFor(title);
  const letter = (title || 'E').trim().charAt(0).toUpperCase();
  const badgeStyle =
    badgeTone === 'green'
      ? { backgroundColor: '#12B76A' }
      : badgeTone === 'orange'
        ? { backgroundColor: colors.ember }
        : { backgroundColor: '#7C3AED' };

  return (
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.art, { height }, style]}
    >
      <View style={styles.ring} />
      <Text style={styles.letter}>{letter}</Text>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={18} color="#FFFFFF" />
      </View>
      {badge ? (
        <View style={[styles.badge, badgeStyle]}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  art: { borderRadius: 16, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  ring: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 14,
    borderColor: 'rgba(255,255,255,0.10)',
    right: -24,
    top: -24,
  },
  letter: { color: 'rgba(255,255,255,0.9)', fontSize: 38, fontWeight: '800', letterSpacing: -1 },
  iconWrap: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { position: 'absolute', top: 8, left: 8, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
});
