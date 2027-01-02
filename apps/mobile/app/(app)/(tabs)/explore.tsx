import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../../../components/brand';
import { CourseGridCard } from '../../../components/course-card';
import { Chip, ErrorNote, PrimaryButton, Screen, SectionHead, styles as ui } from '../../../components/ui';
import { ApiError, listCategories, listCourses } from '../../../lib/api';
import { colors, gradients } from '../../../lib/theme';
import type { Category, CourseSummary } from '../../../lib/types';

const CATEGORY_ICONS: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  'art-design': 'color-palette-outline',
  business: 'briefcase-outline',
  'data-science': 'analytics-outline',
  design: 'brush-outline',
  development: 'code-slash-outline',
  marketing: 'megaphone-outline',
  programming: 'terminal-outline',
  technology: 'hardware-chip-outline',
};

/** Explore Courses tab (mockup page 37): search, featured courses, popular categories and lists. */
export default function ExploreScreen() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [page, cats] = await Promise.all([
        listCourses({ limit: 12, sort: 'newest' }),
        listCategories().catch(() => [] as Category[]),
      ]);
      setCourses(page.items);
      setCategories(cats);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load courses.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const featured = courses.slice(0, 4);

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
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            style={styles.bell}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={styles.title}>
            Explore <Text style={styles.accent}>Courses</Text>
          </Text>
          <Text style={ui.subheading}>Discover thousands of courses from expert instructors.</Text>
        </View>

        <Pressable style={styles.searchBar} onPress={() => router.push('/search')} accessibilityRole="button">
          <Ionicons name="search" size={19} color={colors.textMuted} />
          <Text style={styles.searchPlaceholder}>Search courses…</Text>
          <Pressable
            onPress={() => router.push('/course-filters')}
            accessibilityRole="button"
            accessibilityLabel="Open course filters"
            hitSlop={8}
          >
            <Ionicons name="options-outline" size={20} color={colors.ember} />
          </Pressable>
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All" icon="grid-outline" active onPress={() => router.push('/courses')} />
          {categories.slice(0, 10).map((item) => (
            <Chip key={item.id} label={item.name} onPress={() => router.push(`/category/${item.slug}`)} />
          ))}
        </ScrollView>

        <View style={styles.quickLinks}>
          <Pressable style={styles.quickCard} onPress={() => router.push('/popular-courses')} accessibilityRole="button">
            <Ionicons name="flame-outline" size={18} color={colors.ember} />
            <Text style={styles.quickText}>Popular</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/featured-courses')} accessibilityRole="button">
            <Ionicons name="star-outline" size={18} color={colors.gold} />
            <Text style={styles.quickText}>Featured</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/recommended-courses')} accessibilityRole="button">
            <Ionicons name="sparkles-outline" size={18} color={colors.violet} />
            <Text style={styles.quickText}>For You</Text>
          </Pressable>
        </View>

        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : (
          <>
            <SectionHead
              title="Featured Courses"
              icon="star-outline"
              actionLabel="View All"
              onAction={() => router.push('/featured-courses')}
            />
            {featured.length === 0 ? (
              <View style={ui.card}>
                <Text style={ui.cardText}>No courses are published yet. Check back soon.</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {featured.map((course) => (
                  <View key={course.id} style={styles.gridItem}>
                    <CourseGridCard course={course} />
                  </View>
                ))}
              </View>
            )}

            <SectionHead
              title="Popular Categories"
              icon="grid-outline"
              actionLabel="See All"
              onAction={() => router.push('/categories')}
            />
            <View style={styles.catGrid}>
              {categories.slice(0, 8).map((cat) => (
                <Pressable
                  key={cat.id}
                  style={styles.catCard}
                  onPress={() => router.push(`/category/${cat.slug}`)}
                  accessibilityRole="button"
                >
                  <View style={styles.catIcon}>
                    <Ionicons name={CATEGORY_ICONS[cat.slug] ?? 'school-outline'} size={19} color={colors.violet} />
                  </View>
                  <Text style={styles.catName} numberOfLines={2}>
                    {cat.name}
                  </Text>
                </Pressable>
              ))}
            </View>
            <PrimaryButton title="See All Courses" icon="arrow-forward" onPress={() => router.push('/courses')} />
          </>
        )}

        <LinearGradient colors={['#5B21B6', '#7C3AED', '#C2410C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Learn. Grow. Achieve More.</Text>
            <Text style={styles.bannerText}>Start a new course today and build a skill you can use.</Text>
          </View>
          <PrimaryButton title="Get Started" onPress={() => router.push('/my-quizzes')} />
        </LinearGradient>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  bell: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(19,11,43,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { gap: 6, marginTop: 2 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: colors.ember },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  searchPlaceholder: { flex: 1, color: colors.textMuted, fontSize: 14.5 },
  chips: { gap: 8, paddingVertical: 2, paddingRight: 6 },
  quickLinks: { flexDirection: 'row', gap: 8 },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 11,
  },
  quickText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  loader: { marginVertical: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: '48%', flexGrow: 1 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catCard: {
    width: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  catIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: { color: colors.text, fontSize: 11.5, fontWeight: '700', textAlign: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 16, marginTop: 4 },
  bannerTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  bannerText: { color: '#EDE6FF', fontSize: 12.5, marginTop: 2, lineHeight: 18 },
});
