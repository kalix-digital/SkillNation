import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../../../components/brand';
import { CourseArt } from '../../../components/course-art';
import { ErrorNote, Field, PrimaryButton, ProgressBar, Screen, styles as ui } from '../../../components/ui';
import { ApiError, listEnrolments } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { colors, formatLearningTime, formatMinutes, gradients, initials } from '../../../lib/theme';
import type { EnrolmentSummary } from '../../../lib/types';

function statusBadge(item: EnrolmentSummary): { label: string; tone: 'purple' | 'green' | 'orange' } {
  if (item.status === 'completed') return { label: 'Completed', tone: 'green' };
  if (item.progress.percent > 0) return { label: 'Continue', tone: 'purple' };
  return { label: 'Free', tone: 'green' };
}

/** Student home dashboard (mockup page 20), built from real enrolment and account data. */
export default function DashboardScreen() {
  const router = useRouter();
  const { me, session, signOut } = useAuth();
  const [enrolments, setEnrolments] = useState<EnrolmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setEnrolments(await listEnrolments(50));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'unauthenticated') {
        await signOut();
        router.replace('/login');
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Cannot load your courses.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, signOut]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Stand-alone quiz links: accept a full link or the token itself.
  function openQuizLink(): void {
    setLinkError(null);
    let value = linkInput.trim();
    const marker = value.includes('/quiz-link/') ? '/quiz-link/' : value.includes('/quiz/') ? '/quiz/' : null;
    if (marker) {
      value = value.slice(value.indexOf(marker) + marker.length).split(/[?#/]/)[0] ?? '';
    }
    if (!/^[a-z0-9]{20,64}$/.test(value)) {
      setLinkError('Paste the full quiz link or its token.');
      return;
    }
    setLinkInput('');
    router.push(`/quiz-link/${value}`);
  }

  const active = enrolments.filter((item) => item.status !== 'cancelled');
  const completed = active.filter((item) => item.status === 'completed').length;
  const lessonsDone = active.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const learnedSeconds = active.reduce((sum, item) => sum + (item.learnedSeconds ?? 0), 0);
  const sorted = [...active].sort((a, b) => {
    const aTime = Date.parse(a.lastActivityAt ?? a.enrolledAt);
    const bTime = Date.parse(b.lastActivityAt ?? b.enrolledAt);
    return bTime - aTime;
  });
  const featured =
    sorted.find((item) => item.status === 'active' && item.progress.percent > 0 && item.nextLesson) ??
    sorted.find((item) => item.status === 'active' && item.nextLesson) ??
    sorted[0];

  const fullName = (me?.actor.displayName || '').trim();
  const firstName = fullName.split(/\s+/)[0] || session?.actor.email?.split('@')[0] || 'Learner';
  const avatarText = initials(fullName || session?.actor.email || 'Learner');

  function openNext(item: EnrolmentSummary): void {
    if (item.nextLesson) router.push(`/learn/${item.courseId}/${item.nextLesson.id}`);
    else router.push(`/course/${item.slug}`);
  }

  const stats: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; label: string; tint: string }[] = [
    { icon: 'book-outline', value: String(active.length), label: 'Enrolled', tint: '#34D399' },
    { icon: 'checkmark-circle-outline', value: String(completed), label: 'Completed', tint: '#FBBF24' },
    { icon: 'play-circle-outline', value: String(lessonsDone), label: 'Lessons', tint: '#C084FC' },
    { icon: 'time-outline', value: formatLearningTime(learnedSeconds), label: 'Learning', tint: '#FB923C' },
  ];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={colors.ember}
          />
        }
      >
        <View style={styles.topBar}>
          <Logo size="md" />
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={styles.avatarRing}
          >
            <LinearGradient colors={gradients.purple} style={styles.avatar}>
              <Text style={styles.avatarText}>{avatarText}</Text>
            </LinearGradient>
            <View style={styles.onlineDot} />
          </Pressable>
        </View>

        <ErrorNote message={error} />

        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroGlow} />
          <Text style={styles.heroHello}>Welcome Back,</Text>
          <Text style={styles.heroName}>
            {firstName}
            <Text style={styles.heroAccent}>!</Text>
          </Text>
          <Text style={styles.heroText}>Keep learning and achieve your goals with ednori.</Text>
          <Pressable
            onPress={() => (featured ? openNext(featured) : router.push('/courses'))}
            accessibilityRole="button"
            style={styles.heroButtonWrap}
          >
            <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.heroButton}>
              <Ionicons name="play" size={16} color="#1A0B00" />
              <Text style={styles.heroButtonText}>{featured ? 'Continue Learning' : 'Start Learning'}</Text>
              <Ionicons name="arrow-forward" size={16} color="#1A0B00" />
            </LinearGradient>
          </Pressable>
        </LinearGradient>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : featured ? (
          <View style={styles.continueCard}>
            <View style={styles.continueTop}>
              <CourseArt title={featured.title} height={92} style={styles.continueArt} badge={statusBadge(featured).label} badgeTone={statusBadge(featured).tone} />
              <View style={styles.continueInfo}>
                <Text style={styles.continueTitle} numberOfLines={2}>
                  {featured.title}
                </Text>
                <Text style={ui.meta}>
                  {featured.progress.completedLessons} of {featured.progress.totalLessons} lessons
                  {featured.durationMinutes ? ` · ${formatMinutes(featured.durationMinutes)}` : ''}
                </Text>
                <View style={styles.progressRow}>
                  <View style={styles.progressFlex}>
                    <ProgressBar percent={featured.progress.percent} />
                  </View>
                  <Text style={styles.percent}>{featured.progress.percent}%</Text>
                </View>
                {featured.nextLesson ? (
                  <Text style={ui.meta} numberOfLines={1}>
                    Next: {featured.nextLesson.title}
                  </Text>
                ) : null}
              </View>
            </View>
            <Pressable onPress={() => openNext(featured)} accessibilityRole="button" style={styles.continueAction}>
              <LinearGradient colors={gradients.purple} style={styles.playCircle}>
                <Ionicons name="play" size={18} color="#FFFFFF" />
              </LinearGradient>
              <View style={styles.continueActionText}>
                <Text style={styles.continueActionTitle}>
                  {featured.status === 'completed' ? 'Review Lesson' : featured.progress.percent > 0 ? 'Continue Lesson' : 'Start Course'}
                </Text>
                <Text style={ui.meta} numberOfLines={1}>
                  {featured.nextLesson ? featured.nextLesson.title : 'Open course'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.ember} />
            </Pressable>
          </View>
        ) : (
          <View style={ui.card}>
            <Text style={ui.cardTitle}>Start learning today</Text>
            <Text style={ui.cardText}>You have not enrolled in a course yet. Free courses let you start right away.</Text>
            <PrimaryButton title="Browse Courses" icon="arrow-forward" onPress={() => router.push('/courses')} />
          </View>
        )}

        <View style={styles.statsRow}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <Ionicons name={stat.icon} size={19} color={stat.tint} />
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                {stat.value}
              </Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHead}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="library-outline" size={19} color={colors.violet} />
            <Text style={ui.sectionTitle}>My Courses</Text>
          </View>
          <Pressable onPress={() => router.push('/courses')} accessibilityRole="button" hitSlop={8} style={styles.viewAll}>
            <Text style={styles.viewAllText}>View All</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.ember} />
          </Pressable>
        </View>

        {active.length === 0 ? (
          <View style={ui.card}>
            <Text style={ui.cardTitle}>No courses yet</Text>
            <Text style={ui.cardText}>Open the course catalogue and enrol in a course to see it here.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.courseRow}>
            {sorted.slice(0, 8).map((item) => {
              const badge = statusBadge(item);
              return (
                <Pressable
                  key={item.courseId}
                  style={styles.courseCard}
                  onPress={() => router.push(`/course/${item.slug}`)}
                  accessibilityRole="button"
                >
                  <CourseArt title={item.title} height={96} badge={badge.label} badgeTone={badge.tone} />
                  <Text style={styles.courseTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={ui.meta} numberOfLines={1}>
                    {item.category.name}
                    {item.instructorName ? ` · ${item.instructorName}` : ''}
                  </Text>
                  <View style={styles.progressRow}>
                    <View style={styles.progressFlex}>
                      <ProgressBar percent={item.progress.percent} height={6} />
                    </View>
                    <Text style={styles.percentSmall}>{item.progress.percent}%</Text>
                  </View>
                  <Pressable
                    onPress={() => openNext(item)}
                    accessibilityRole="button"
                    style={styles.courseButtonWrap}
                  >
                    <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.courseButton}>
                      <Text style={styles.courseButtonText} numberOfLines={1}>
                        {item.status === 'completed'
                          ? 'Review Course'
                          : item.progress.percent > 0
                            ? 'Continue Learning'
                            : 'Start Course'}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.sectionHead}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="link-outline" size={19} color={colors.violet} />
            <Text style={ui.sectionTitle}>Have a quiz link?</Text>
          </View>
        </View>
        <View style={ui.card}>
          <Text style={ui.cardText}>Paste the link your instructor shared, or its token, to open the quiz.</Text>
          <Field
            label="Quiz link"
            value={linkInput}
            onChangeText={setLinkInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://…/quiz/… or the token"
          />
          <ErrorNote message={linkError} />
          <PrimaryButton title="Open Quiz Link" variant="secondary" icon="open-outline" onPress={openQuizLink} />
        </View>

        <View style={styles.sectionHead}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="grid-outline" size={19} color={colors.violet} />
            <Text style={ui.sectionTitle}>Quick Links</Text>
          </View>
        </View>
        <View style={styles.quickGrid}>
          {([
            ['Learning Stats', '/learning-stats', 'stats-chart-outline'],
            ['Continue', '/continue-learning', 'play-circle-outline'],
            ['Learning Goals', '/learning-goals', 'flag-outline'],
            ['Calendar', '/learning-calendar', 'calendar-outline'],
            ['Activity', '/learning-activity', 'pulse-outline'],
            ['My Quizzes', '/my-quizzes', 'help-buoy-outline'],
            ['Quiz History', '/quiz-history', 'time-outline'],
            ['Saved Courses', '/saved-courses', 'bookmark-outline'],
            ['Recently Viewed', '/recently-viewed', 'eye-outline'],
            ['Popular', '/popular-courses', 'flame-outline'],
            ['Featured', '/featured-courses', 'star-outline'],
            ['Recommended', '/recommended-courses', 'sparkles-outline'],
            ['Categories', '/categories', 'folder-outline'],
            ['Search', '/search', 'search-outline'],
            ['Downloads', '/downloads', 'download-outline'],
            ['Notifications', '/notification-settings', 'notifications-outline'],
            ['Deep Links', '/deep-links', 'link-outline'],
          ] as [string, string, React.ComponentProps<typeof Ionicons>['name']][]).map(([label, href, icon]) => (
            <Pressable key={href} style={styles.quickItem} onPress={() => router.push(href)} accessibilityRole="button">
              <Ionicons name={icon} size={18} color={colors.violet} />
              <Text style={styles.quickLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  avatarRing: { padding: 3, borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  onlineDot: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.success,
    borderWidth: 2,
    borderColor: colors.background,
  },
  hero: {
    borderRadius: 26,
    padding: 20,
    gap: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#4B2CA3',
  },
  heroGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    right: -70,
    top: -70,
    backgroundColor: 'rgba(255,138,31,0.16)',
  },
  heroHello: { color: '#E9E3FA', fontSize: 18, fontWeight: '700' },
  heroName: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  heroAccent: { color: colors.ember },
  heroText: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 8 },
  heroButtonWrap: { alignSelf: 'flex-start' },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  heroButtonText: { color: '#1A0B00', fontSize: 14.5, fontWeight: '800' },
  loader: { marginVertical: 24 },
  continueCard: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  continueTop: { flexDirection: 'row', gap: 12 },
  continueArt: { width: 92 },
  continueInfo: { flex: 1, gap: 5, justifyContent: 'center' },
  continueTitle: { color: colors.text, fontSize: 16, fontWeight: '800', lineHeight: 21 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  progressFlex: { flex: 1 },
  percent: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
  percentSmall: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  continueAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
    paddingTop: 12,
  },
  playCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  continueActionText: { flex: 1, gap: 1 },
  continueActionTitle: { color: colors.text, fontSize: 14.5, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: 8 },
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
  statLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '600' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { color: colors.ember, fontSize: 13.5, fontWeight: '800' },
  courseRow: { gap: 12, paddingRight: 4, paddingBottom: 2 },
  courseCard: {
    width: 190,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    gap: 7,
  },
  courseTitle: { color: colors.text, fontSize: 14.5, fontWeight: '800', lineHeight: 19, minHeight: 38 },
  courseButtonWrap: { marginTop: 2 },
  courseButton: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 10, alignItems: 'center' },
  courseButtonText: { color: '#1A0B00', fontSize: 12.5, fontWeight: '800' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  quickLabel: { color: colors.text, fontSize: 13, fontWeight: '700' },
});
