import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlowBackdrop, Logo, RoundButton, type IconName } from './brand';
import { colors, gradients } from '../lib/theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <GlowBackdrop />
      {children}
    </SafeAreaView>
  );
}

/** Top bar used on every inner page: back arrow, the ednori logo and an optional right action. */
export function PageHeader({
  onBack,
  right,
  backLabel = 'Go back',
}: {
  onBack?: () => void;
  right?: ReactNode;
  backLabel?: string;
}) {
  const router = useRouter();
  return (
    <View style={styles.pageHeader}>
      <RoundButton
        icon="arrow-back"
        label={backLabel}
        onPress={() => {
          if (onBack) onBack();
          else if (router.canGoBack()) router.back();
          else router.replace('/dashboard');
        }}
      />
      <Logo size="sm" />
      <View style={styles.pageHeaderRight}>{right ?? <View style={{ width: 42 }} />}</View>
    </View>
  );
}

/** Section title row with an icon and an optional link on the right. */
export function SectionHead({
  title,
  icon,
  actionLabel,
  onAction,
}: {
  title: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionHeadLeft}>
        {icon ? <Ionicons name={icon} size={19} color={colors.violet} /> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.viewAll}>
          <Text style={styles.viewAllText}>{actionLabel}</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.ember} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Honest note for a page or action the server does not support yet. */
export function InfoNote({ text, tone = 'info' }: { text: string; tone?: 'info' | 'success' | 'warn' }) {
  const tint = tone === 'success' ? colors.success : tone === 'warn' ? colors.ember : colors.violet;
  const bg =
    tone === 'success'
      ? 'rgba(52,211,153,0.10)'
      : tone === 'warn'
        ? 'rgba(255,138,31,0.10)'
        : 'rgba(167,139,250,0.10)';
  const border =
    tone === 'success'
      ? 'rgba(52,211,153,0.38)'
      : tone === 'warn'
        ? 'rgba(255,138,31,0.38)'
        : 'rgba(167,139,250,0.32)';
  return (
    <View style={[styles.infoNote, { backgroundColor: bg, borderColor: border }]}>
      <Ionicons
        name={tone === 'success' ? 'checkmark-circle-outline' : tone === 'warn' ? 'information-circle-outline' : 'information-circle-outline'}
        size={17}
        color={tint}
        style={{ marginTop: 1 }}
      />
      <Text style={[styles.infoNoteText, { color: tint }]}>{text}</Text>
    </View>
  );
}

/** Centered empty or not-yet-available state card. */
export function EmptyState({
  icon = 'sparkles-outline',
  title,
  text,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[styles.card, styles.emptyState]}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.violet} />
      </View>
      <Text style={[styles.cardTitle, { textAlign: 'center' }]}>{title}</Text>
      {text ? <Text style={[styles.cardText, { textAlign: 'center' }]}>{text}</Text> : null}
      {actionLabel && onAction ? (
        <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
          <PrimaryButton title={actionLabel} icon="arrow-forward" onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/** Small stat card: icon, big value, caption. */
export function StatCard({ icon, value, label, tint = colors.violet }: { icon: IconName; value: string; label: string; tint?: string }) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon} size={18} color={tint} />
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function Field({
  label,
  icon,
  right,
  ...props
}: TextInputProps & { label: string; icon?: IconName; right?: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, props.multiline ? styles.inputWrapMultiline : null]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.textMuted} style={styles.inputIcon} /> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, props.multiline ? styles.inputMultiline : null]}
          {...props}
        />
        {right}
      </View>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'purple';
  icon?: IconName;
}) {
  const isDisabled = disabled || loading;
  const palette = variant === 'primary' ? gradients.primary : variant === 'purple' ? gradients.purple : null;
  const textColor = variant === 'secondary' ? colors.text : variant === 'purple' ? '#FFFFFF' : '#1A0B00';

  const inner = loading ? (
    <ActivityIndicator color={textColor} />
  ) : (
    <View style={styles.buttonInner}>
      {icon ? <Ionicons name={icon} size={18} color={textColor} /> : null}
      <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [styles.buttonOuter, isDisabled ? styles.buttonDisabled : null, pressed ? styles.buttonPressed : null]}
    >
      {palette ? (
        <LinearGradient colors={palette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.button}>
          {inner}
        </LinearGradient>
      ) : (
        <View style={[styles.button, styles.buttonSecondary]}>{inner}</View>
      )}
    </Pressable>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.note} role="alert">
      <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
      <Text style={styles.noteText}>{message}</Text>
    </View>
  );
}

export function ProgressBar({ percent, height = 8 }: { percent: number; height?: number }) {
  const value = Math.min(100, Math.max(0, percent));
  return (
    <View style={[styles.progressTrack, { height }]}>
      <LinearGradient
        colors={gradients.purple}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.progressFill, { width: `${value}%`, height }]}
      />
    </View>
  );
}

export function Chip({
  label,
  active = false,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  const content = (
    <View style={styles.chipInner}>
      {icon ? <Ionicons name={icon} size={14} color={active ? '#FFFFFF' : colors.textSecondary} /> : null}
      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{label}</Text>
    </View>
  );
  if (active) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: true }}>
        <LinearGradient colors={gradients.purple} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.chip}>
          {content}
        </LinearGradient>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: false }}
      style={[styles.chip, styles.chipIdle]}
    >
      {content}
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48, gap: 16 },
  heading: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  subheading: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  card: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  cardText: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 },
  meta: { color: colors.textMuted, fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  field: { gap: 7 },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  inputWrapMultiline: { alignItems: 'flex-start', paddingVertical: 4 },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 15,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  buttonOuter: { borderRadius: 999 },
  button: {
    borderRadius: 999,
    paddingVertical: 15,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonSecondary: {
    backgroundColor: 'rgba(124,58,237,0.12)',
    borderColor: '#5B3FA8',
    borderWidth: 1,
  },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.88 },
  buttonText: { fontSize: 15.5, fontWeight: '800', letterSpacing: 0.1 },
  link: { color: colors.ember, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(248,113,113,0.12)',
    borderColor: 'rgba(248,113,113,0.4)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  noteText: { color: colors.danger, fontSize: 13, lineHeight: 18, flex: 1 },
  progressTrack: { backgroundColor: colors.overlay, borderRadius: 999, overflow: 'hidden' },
  progressFill: { borderRadius: 999 },
  chip: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 15 },
  chipIdle: { backgroundColor: colors.raised, borderColor: colors.line, borderWidth: 1 },
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  pageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  pageHeaderRight: { minWidth: 42, alignItems: 'flex-end' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { color: colors.ember, fontSize: 13.5, fontWeight: '800' },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  infoNoteText: { fontSize: 12.5, lineHeight: 18, flex: 1, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '600', textAlign: 'center' },
});
