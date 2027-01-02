import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CourseArt } from './course-art';
import { CourseRowCard } from './course-card';
import { EmptyState, ErrorNote, InfoNote, PageHeader, PrimaryButton, ProgressBar, Screen, SectionHead, styles as ui } from './ui';
import { ApiError, listBookmarks, listEnrolments } from '../lib/api';
import { colors, formatMinutes, gradients } from '../lib/theme';
import type { BookmarkItem, CourseBookmark, EnrolmentSummary } from '../lib/types';

export type MyCoursesFilter = 'all' | 'ongoing' | 'completed' | 'saved' | 'recently-viewed';

const TABS: { key: MyCoursesFilter; label: string; href: string }[] = [
  { key: 'all', label: 'All', href: '/my-courses' },
  { key: 'ongoing', label: 'In Progress', href: '/my-courses/ongoing' },
  { key: 'completed', label: 'Completed', href: '/my-courses/completed' },
  { key: 'saved', label: 'Saved', href: '/saved-courses' },
  { key: 'recently-viewed', label: 'Recent', href: '/recently-viewed' },
];

/** My Learning hub (mockup page 23) with the ongoing, completed, saved and recent views (24–27). */
export function MyCoursesView({ filter, showHeader = false }: { filter: MyCoursesFilter; showHeader?: boolean }) {
  const router = useRouter();
  const [enrolments, setEnrolments] = useState<EnrolmentSummary[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      if (filter === 'saved') {
        setBookmarks(await listBookmarks());
      } else {
        setEnrolments(await listEnrolments(60));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your courses.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const active = enrolments.filter((item) => item.status !== 'cancelled');
  const ongoing = active.filter((item) => item.status === 'active' && item.progress.percent < 100);
  const completed = active.filter((item) => item.status === 'completed' || item.progress.percent >= 100);
  const recent = [...active].sort(
    (a, b) => Date.parse(b.lastActivityAt ?? b.enrolledAt) - Date.parse(a.lastActivityAt ?? a.enrolledAt),
  );
  const list =
    filter === 'ongoing' ? ongoing : filter === 'completed' ? completed : filter === 'recently-viewed' ? recent : active;
  const savedCourses = bookmarks.filter((item): item is CourseBookmark => item.kind === 'course');

  function openNext(item: EnrolmentSummary): void {
    if (item.nextLesson) router.push(`/learn/${item.courseId}/${item.nextLesson.id}`);
    else router.push(`/learning-dashboard/${item.courseId}`);
  }

  const emptyText: Record<MyCoursesFilter, { title: string; text: string }> = {
    all: { title: 'No courses yet', text: 'Explore the catalogue and enrol in a course to start learning.' },
    ongoing: { title: 'No course in progress', text: 'Courses you have started show here until you finish them.' },
    completed: { title: 'No completed courses yet', text: 'Finish all lessons of a course to see it here.' },
    saved: { title: 'No saved courses', text: 'Save a course from its page to find it here later.' },
    'recently-viewed': {
      title: 'No recent activity yet',
      text: 'Your enrolled courses, newest activity first, show here. Browsing history is not stored on the server yet.',
    },
  };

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
        {showHeader ? <PageHeader /> : null}
        <View style={styles.hero}>
          <Text style={styles.title}>
            My <Text style={styles.accent}>Learning</Text>
          </Text>
          <Text style={ui.subheading}>Manage and continue your learning journey with ednori.</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map((tab) => {
            const isActive = tab.key === filter;
            return (
              <Pressable
                key={tab.key}
                onPress={() => router.push(tab.href as never)}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
              >
                {isActive ? (
                  <LinearGradient colors={gradients.purple} style={styles.tab}>
                    <Text style={styles.tabTextActive}>{tab.label}</Text>
                  </LinearGradient>
                ) : (
                  <View style={[styles.tab, styles.tabIdle]}>
                    <Text style={styles.tabText}>{tab.label}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : filter === 'saved' ? (
          savedCourses.length === 0 && !error ? (
            <EmptyState
              icon="bookmark-outline"
              title={emptyText.saved.title}
              text={emptyText.saved.text}
              actionLabel="Explore Courses"
              onAction={() => router.push('/explore')}
            />
          ) : (
            <>
              <SectionHead title="Saved Courses" icon="bookmark-outline" />
              {savedCourses.map((item) => (
                <CourseRowCard
                  key={item.id}
                  course={{
                    title: item.title,
                    slug: item.courseSlug,
                    category: { id: item.courseId, slug: item.courseSlug, name: item.categoryName },
                    accessType: 'free',
                    price: { amount: 0, currency: 'NGN' },
                    lessonCount: 0,
                    durationMinutes: 0,
                  }}
                />
              ))}
              {bookmarks.some((item) => item.kind !== 'course') ? (
                <InfoNote text="Saved instructors and articles show on the website. This app shows saved courses here." />
              ) : null}
            </>
          )
        ) : list.length === 0 && !error ? (
          <EmptyState
            icon="library-outline"
            title={emptyText[filter].title}
            text={emptyText[filter].text}
            actionLabel="Explore Courses"
            onAction={() => router.push('/explore')}
          />
        ) : (
          list.map((item) => (
            <View key={item.courseId} style={styles.card}>
              <Pressable onPress={() => router.push(`/learning-dashboard/${item.courseId}`)} accessibilityRole="button" style={styles.cardTop}>
                <CourseArt
                  title={item.title}
                  height={86}
                  style={styles.art}
                  badge={item.status === 'completed' ? 'Completed' : item.progress.percent > 0 ? 'In Progress' : 'Not Started'}
                  badgeTone={item.status === 'completed' ? 'green' : item.progress.percent > 0 ? 'purple' : 'orange'}
                />
                <View style={styles.info}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={ui.meta} numberOfLines={1}>
                    {item.category.name}
                    {item.instructorName ? ` · ${item.instructorName}` : ''}
                  </Text>
                  <View style={styles.progressRow}>
                    <View style={{ flex: 1 }}>
                      <ProgressBar percent={item.progress.percent} height={6} />
                    </View>
                    <Text style={styles.percent}>{item.progress.percent}%</Text>
                  </View>
                  <Text style={ui.meta} numberOfLines={1}>
                    {item.progress.completedLessons} of {item.progress.totalLessons} lessons
                    {item.durationMinutes ? ` · ${formatMinutes(item.durationMinutes)}` : ''}
                  </Text>
                </View>
              </Pressable>
              <PrimaryButton
                title={
                  item.status === 'completed'
                    ? 'Review Course'
                    : item.progress.percent > 0
                      ? 'Continue Learning'
                      : 'Start Course'
                }
                icon="play"
                onPress={() => openNext(item)}
              />
            </View>
          ))
        )}

        <LinearGradient colors={['#2A1768', '#3D1F86']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Keep Learning!</Text>
            <Text style={styles.bannerText}>Your knowledge journey never stops.</Text>
          </View>
          <PrimaryButton title="Explore More" onPress={() => router.push('/explore')} />
        </LinearGradient>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 14 },
  hero: { gap: 6, marginTop: 4 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: colors.ember },
  tabs: { gap: 8, paddingVertical: 2, paddingRight: 6 },
  tab: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 15 },
  tabIdle: { backgroundColor: colors.raised, borderColor: colors.line, borderWidth: 1 },
  tabText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  loader: { marginVertical: 30 },
  card: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  cardTop: { flexDirection: 'row', gap: 12 },
  art: { width: 96 },
  info: { flex: 1, gap: 4, justifyContent: 'center' },
  cardTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800', lineHeight: 20 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  percent: { color: colors.text, fontSize: 12, fontWeight: '800' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    marginTop: 4,
  },
  bannerTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  bannerText: { color: colors.textSecondary, fontSize: 12.5, marginTop: 2 },
});
