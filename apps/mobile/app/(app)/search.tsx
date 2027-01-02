import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { CourseGridCard } from '../../components/course-card';
import { EmptyState, ErrorNote, Field, PageHeader, Screen, styles as ui } from '../../components/ui';
import { ApiError, searchSite } from '../../lib/api';
import { colors } from '../../lib/theme';
import type { CourseSummary, SearchOutput } from '../../lib/types';

function toSummary(item: SearchOutput['courses'][number]): CourseSummary {
  return {
    id: item.slug,
    slug: item.slug,
    title: item.title,
    subtitle: item.summary,
    category: { id: item.categoryName ?? '', slug: '', name: item.categoryName ?? 'Course' },
    level: 'beginner',
    accessType: item.accessType,
    price: item.price,
    thumbnailUrl: null,
    instructor: null,
    rating: null,
    lessonCount: 0,
    durationMinutes: 0,
    publishedAt: null,
  };
}

/** Course Search / Search Results (pages 35-36). */
export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [submitted, setSubmitted] = useState(typeof params.q === 'string' ? params.q : '');
  const [result, setResult] = useState<SearchOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = submitted.trim();
    if (!q) {
      setResult(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    searchSite(q, 'courses')
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Search failed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [submitted]);

  const courses = (result?.courses ?? []).map(toSummary);

  return (
    <Screen>
      <FlatList
        data={courses}
        keyExtractor={(item) => item.slug}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageHeader />
            <Text style={ui.heading}>Search</Text>
            <Text style={ui.subheading}>Find courses by title, topic, or keyword.</Text>
            <Field
              label="Search courses"
              icon="search-outline"
              value={query}
              onChangeText={setQuery}
              placeholder="Try: video editing, web design..."
              returnKeyType="search"
              onSubmitEditing={() => setSubmitted(query)}
              right={
                query ? (
                  <Pressable onPress={() => { setQuery(''); setSubmitted(''); }} accessibilityRole="button" hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                ) : null
              }
            />
            <View style={styles.quickRow}>
              {['All Courses', 'Categories', 'Filters'].map((label) => (
                <Pressable
                  key={label}
                  style={styles.quick}
                  onPress={() =>
                    router.push(label === 'All Courses' ? '/courses' : label === 'Categories' ? '/categories' : '/course-filters')
                  }
                  accessibilityRole="button"
                >
                  <Text style={styles.quickText}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <ErrorNote message={error} />
            {submitted.trim() ? (
              <Text style={ui.meta}>
                {loading ? 'Searching...' : `Results for "${submitted.trim()}"${result ? ` (${result.counts.courses})` : ''}`}
              </Text>
            ) : (
              <Text style={ui.meta}>Type a search and press Search.</Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ flex: 1 }}>
            <CourseGridCard course={item} />
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.ember} style={{ marginVertical: 30 }} />
          ) : submitted.trim() && !error ? (
            <EmptyState
              icon="search-outline"
              title="No results found"
              text={`We could not find courses for "${submitted.trim()}". Try a different word.`}
              actionLabel="Browse all courses"
              onAction={() => router.push('/courses')}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 12 },
  column: { gap: 12 },
  quickRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  quick: { backgroundColor: colors.raised, borderColor: colors.lineSoft, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  quickText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
});
