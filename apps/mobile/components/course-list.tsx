import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { CourseGridCard } from './course-card';
import { EmptyState, ErrorNote, InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from './ui';
import { ApiError, listCourses, type CourseListParams } from '../lib/api';
import { colors } from '../lib/theme';
import type { CourseSummary } from '../lib/types';

/** Shared grid list used by Popular, Featured, Recommended and the category page. */
export function CourseListScreen({
  title,
  accent,
  subtitle,
  params,
  note,
  emptyTitle = 'No courses found',
  emptyText = 'Try another category or check back soon.',
}: {
  title: string;
  accent?: string;
  subtitle: string;
  params: CourseListParams;
  note?: string;
  emptyTitle?: string;
  emptyText?: string;
}) {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (cursor: string | null, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await listCourses({ ...params, cursor, limit: 20 });
        setCourses((prev) => (append ? [...prev, ...result.items] : result.items));
        setNextCursor(result.page?.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Cannot load courses.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [params.category, params.price, params.search, params.sort],
  );

  useEffect(() => {
    void load(null, false);
  }, [load]);

  return (
    <Screen>
      <FlatList
        data={courses}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onEndReached={() => {
          if (nextCursor && !loadingMore) void load(nextCursor, true);
        }}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageHeader />
            <View style={{ gap: 6 }}>
              <Text style={styles.title}>
                {title} {accent ? <Text style={styles.accent}>{accent}</Text> : null}
              </Text>
              <Text style={ui.subheading}>{subtitle}</Text>
            </View>
            {note ? <InfoNote text={note} /> : null}
            <View style={styles.toolsRow}>
              <Pressable style={styles.tool} onPress={() => router.push('/search')} accessibilityRole="button">
                <Ionicons name="search" size={15} color={colors.textSecondary} />
                <Text style={styles.toolText}>Search</Text>
              </Pressable>
              <Pressable style={styles.tool} onPress={() => router.push('/course-filters')} accessibilityRole="button">
                <Ionicons name="options-outline" size={15} color={colors.textSecondary} />
                <Text style={styles.toolText}>Filters</Text>
              </Pressable>
              <Pressable style={styles.tool} onPress={() => router.push('/categories')} accessibilityRole="button">
                <Ionicons name="grid-outline" size={15} color={colors.textSecondary} />
                <Text style={styles.toolText}>Categories</Text>
              </Pressable>
            </View>
            <ErrorNote message={error} />
            {!loading && courses.length > 0 ? (
              <Text style={ui.meta}>
                {courses.length}
                {nextCursor ? '+' : ''} {courses.length === 1 ? 'course' : 'courses'}
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <CourseGridCard course={item} />
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : !error ? (
            <EmptyState icon="school-outline" title={emptyTitle} text={emptyText} actionLabel="All Courses" onAction={() => router.push('/courses')} />
          ) : undefined
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : nextCursor ? (
            <View style={{ marginTop: 8 }}>
              <PrimaryButton title="Load More" variant="secondary" onPress={() => void load(nextCursor, true)} />
            </View>
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 12 },
  column: { gap: 12 },
  item: { flex: 1 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  accent: { color: colors.ember },
  toolsRow: { flexDirection: 'row', gap: 8 },
  tool: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
  },
  toolText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
  loader: { marginVertical: 30 },
});
