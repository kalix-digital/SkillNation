import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ApiError, listCourses } from '../../../lib/api';
import type { CourseSummary } from '../../../lib/types';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

function formatPrice(course: CourseSummary): string {
  if (course.accessType === 'free') return 'Free';
  const { amount, currency } = course.price;
  return `${currency} ${(amount / 100).toFixed(2)}`;
}

function levelLabel(level: CourseSummary['level']): string {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export default function CoursesScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (search: string, cursor: string | null, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await listCourses({ search, cursor, limit: 20 });
      setCourses((current) => (append ? [...current, ...result.items] : result.items));
      setNextCursor(result.page?.nextCursor ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load courses.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void load(submitted, null, false);
  }, [submitted, load]);

  const loadMore = useCallback(() => {
    if (!nextCursor || loadingMore) return;
    void load(submitted, nextCursor, true);
  }, [load, loadingMore, nextCursor, submitted]);

  return (
    <Screen>
      <FlatList
        data={courses}
        keyExtractor={(item) => item.id}
        contentContainerStyle={ui.content}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={ui.heading}>Courses</Text>
            <Text style={ui.subheading}>Find a course and start learning.</Text>
            <View style={styles.searchRow}>
              <TextInput
                style={[ui.input, styles.searchInput]}
                value={query}
                onChangeText={setQuery}
                placeholder="Search courses"
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                onSubmitEditing={() => setSubmitted(query)}
                autoCapitalize="none"
              />
              <Pressable style={styles.searchButton} onPress={() => setSubmitted(query)} accessibilityRole="button">
                <Text style={styles.searchButtonText}>Search</Text>
              </Pressable>
            </View>
            <ErrorNote message={error} />
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={ui.card} onPress={() => router.push(`/course/${item.slug}`)} accessibilityRole="button">
            <View style={ui.row}>
              <Text style={styles.category}>{item.category.name}</Text>
              <Text style={ui.meta}>· {levelLabel(item.level)}</Text>
            </View>
            <Text style={ui.cardTitle}>{item.title}</Text>
            {item.subtitle ? <Text style={ui.cardText}>{item.subtitle}</Text> : null}
            <View style={ui.row}>
              <Text style={styles.price}>{formatPrice(item)}</Text>
              <Text style={ui.meta}>· {item.lessonCount} lessons</Text>
              {item.instructor ? <Text style={ui.meta}>· {item.instructor.displayName}</Text> : null}
            </View>
          </Pressable>
        )}
        ListEmptyComponent={loading ? <ActivityIndicator color={colors.ember} style={styles.loader} /> : undefined}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : nextCursor ? (
            <PrimaryButton title="Load more" variant="secondary" onPress={loadMore} />
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 10, marginTop: 8 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInput: { flex: 1 },
  searchButton: {
    backgroundColor: colors.emberTo,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  searchButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  category: { color: colors.violet, fontSize: 12, fontWeight: '700' },
  price: { color: colors.emberFrom, fontSize: 13, fontWeight: '700' },
  loader: { marginVertical: 24 },
});
