import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CourseArt } from './course-art';
import { colors, formatMinutes, formatPrice, gradients } from '../lib/theme';
import type { CourseSummary } from '../lib/types';

/** Compact grid card used by All Courses, category, search results and the curated lists. */
export function CourseGridCard({ course }: { course: CourseSummary }) {
  const router = useRouter();
  const isFree = course.accessType !== 'paid';
  return (
    <Pressable
      style={styles.gridCard}
      onPress={() => router.push(`/course/${course.slug}`)}
      accessibilityRole="button"
      accessibilityLabel={`Open course ${course.title}`}
    >
      <CourseArt
        title={course.title}
        height={92}
        badge={isFree ? 'Free' : 'Paid'}
        badgeTone={isFree ? 'green' : 'orange'}
      />
      <Text style={styles.category} numberOfLines={1}>
        {course.category.name}
      </Text>
      <Text style={styles.title} numberOfLines={2}>
        {course.title}
      </Text>
      <View style={styles.metaRow}>
        <Ionicons name="book-outline" size={12} color={colors.textMuted} />
        <Text style={styles.meta}>{course.lessonCount} lessons</Text>
        {course.durationMinutes > 0 ? (
          <>
            <Ionicons name="time-outline" size={12} color={colors.textMuted} />
            <Text style={styles.meta}>{formatMinutes(course.durationMinutes)}</Text>
          </>
        ) : null}
      </View>
      <Text style={[styles.price, isFree ? styles.priceFree : null]} numberOfLines={1}>
        {formatPrice(course.accessType, course.price)}
      </Text>
      <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.button}>
        <Text style={styles.buttonText}>View Course</Text>
        <Ionicons name="arrow-forward" size={13} color="#1A0B00" />
      </LinearGradient>
    </Pressable>
  );
}

/** Wide row card used on hub screens (my courses, saved, continue learning). */
export function CourseRowCard({
  course,
  onPress,
  right,
}: {
  course: Pick<CourseSummary, 'title' | 'category' | 'accessType' | 'price' | 'lessonCount' | 'durationMinutes'> & { slug?: string };
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const handle = onPress ?? (() => course.slug && router.push(`/course/${course.slug}`));
  const isFree = course.accessType !== 'paid';
  return (
    <Pressable style={styles.rowCard} onPress={handle} accessibilityRole="button">
      <CourseArt title={course.title} height={74} style={styles.rowArt} />
      <View style={styles.rowInfo}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {course.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {course.category.name} · {course.lessonCount} lessons
          {course.durationMinutes > 0 ? ` · ${formatMinutes(course.durationMinutes)}` : ''}
        </Text>
        <Text style={[styles.rowPrice, isFree ? styles.priceFree : null]}>
          {formatPrice(course.accessType, course.price)}
        </Text>
      </View>
      {right ?? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gridCard: {
    flex: 1,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 10,
    gap: 5,
  },
  category: { color: colors.violet, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 2 },
  title: { color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 19, minHeight: 38 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  meta: { color: colors.textMuted, fontSize: 11.5 },
  price: { color: colors.ember, fontSize: 13.5, fontWeight: '800' },
  priceFree: { color: colors.success },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 999,
    paddingVertical: 9,
    marginTop: 4,
  },
  buttonText: { color: '#1A0B00', fontSize: 12.5, fontWeight: '800' },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
  },
  rowArt: { width: 86 },
  rowInfo: { flex: 1, gap: 3 },
  rowTitle: { color: colors.text, fontSize: 14.5, fontWeight: '800', lineHeight: 19 },
  rowPrice: { color: colors.ember, fontSize: 12.5, fontWeight: '800' },
});
