import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CourseArt } from '../../../components/course-art';
import { Chip, ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, listCategories, listCourses } from '../../../lib/api';
import { colors, formatMinutes, gradients } from '../../../lib/theme';
import type { Category, CourseSummary } from '../../../lib/types';

function formatPrice(course: CourseSummary): string {
  if (course.accessType === 'free') return 'Free';
  const { amount, currency } = course.price;
  const value = (amount / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return currency === 'NGN' ? `\u20A6${value}` : `${currency} ${value}`;
}

/** All courses and search (mockup pages 31–36). */
export default function CoursesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; price?: string; sort?: string; search?: string }>();
  const [query, setQuery] = useState(typeof params.search === 'string' ? params.search : '');
  const [submitted, setSubmitted] = useState(typeof params.search === 'string' ? params.search : '');
  const [category, setCategory] = useState<string | null>(typeof params.category === 'string' ? params.category : null);
  const [price, setPrice] = useState<'all' | 'free' | 'paid'>(params.price === 'free' || params.price === 'paid' ? params.price : 'all');
  const [sort, setSort] = useState<'newest' | 'popular' | 'price_asc' | 'price_desc'>(
    params.sort === 'popular' || params.sort === 'price_asc' || params.sort === 'price_desc' ? params.sort : 'newest',
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(
    async (search: string, categorySlug: string | null, priceFilter: 'all' | 'free' | 'paid', sortFilter: 'newest' | 'popular' | 'price_asc' | 'price_desc', cursor: string | null, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await listCourses({
          search,
          category: categorySlug ?? undefined,
          price: priceFilter,
          sort: sortFilter,
          cursor,
          limit: 20,
        });
        setCourses((current) => (append ? [...current, ...result.items] : result.items));
        setNextCursor(result.page?.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Cannot load courses.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load(submitted, category, price, sort, null, false);
  }, [submitted, category, price, sort, load]);

  const loadMore = useCallback(() => {
    if (!nextCursor || loadingMore) return;
    void load(submitted, category, price, sort, nextCursor, true);
  }, [category, load, loadingMore, nextCursor, price, sort, submitted]);

  return (
    <Screen>
      <FlatList
        data={courses}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>
                All <Text style={styles.titleAccent}>Courses</Text>
              </Text>
              <LinearGradient colors={gradients.purple} style={styles.titleIcon}>
                <Ionicons name="school" size={20} color="#FFFFFF" />
              </LinearGradient>
            </View>
            <Text style={ui.subheading}>
              Browse the complete collection and start learning today.
            </Text>

            <View style={styles.searchBar}>
              <Ionicons name="search" size={19} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Search courses…"
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                onSubmitEditing={() => setSubmitted(query)}
                autoCapitalize="none"
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setQuery('');
                    setSubmitted('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  hitSlop={8}
                >
                  <Ionicons name="close-circle" size={19} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              <Chip label="All" icon="grid-outline" active={category === null} onPress={() => setCategory(null)} />
              {categories.map((item) => (
                <Chip
                  key={item.id}
                  label={item.name}
                  active={category === item.slug}
                  onPress={() => setCategory(category === item.slug ? null : item.slug)}
                />
              ))}
            </ScrollView>

            <View style={styles.countRow}>
              <Text style={styles.count}>
                {submitted.trim() ? `Results for "${submitted.trim()}"` : category ? categories.find((c) => c.slug === category)?.name ?? 'Courses' : 'All Courses'}
              </Text>
              {!loading ? (
                <Text style={ui.meta}>
                  {courses.length}
                  {nextCursor ? '+' : ''} {courses.length === 1 ? 'course' : 'courses'}
                </Text>
              ) : null}
            </View>
            <ErrorNote message={error} />
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push(`/course/${item.slug}`)}
            accessibilityRole="button"
          >
            <CourseArt
              title={item.title}
              height={96}
              badge={item.accessType === 'free' ? 'Free' : 'Paid'}
              badgeTone={item.accessType === 'free' ? 'green' : 'orange'}
            />
            <Text style={styles.cardCategory} numberOfLines={1}>
              {item.category.name}
            </Text>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.metaRow}>
              <Ionicons name="book-outline" size={12} color={colors.textMuted} />
              <Text style={ui.meta}>{item.lessonCount} lessons</Text>
              {item.durationMinutes > 0 ? (
                <>
                  <Ionicons name="time-outline" size={12} color={colors.textMuted} />
                  <Text style={ui.meta}>{formatMinutes(item.durationMinutes)}</Text>
                </>
              ) : null}
            </View>
            <Text style={[styles.price, item.accessType === 'free' ? styles.priceFree : null]} numberOfLines={1}>
              {formatPrice(item)}
            </Text>
            <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cardButton}>
              <Text style={styles.cardButtonText}>View Course</Text>
              <Ionicons name="arrow-forward" size={13} color="#1A0B00" />
            </LinearGradient>
          </Pressable>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : !error ? (
            <View style={[ui.card, styles.emptyCard]}>
              <Ionicons name="search-outline" size={30} color={colors.textMuted} />
              <Text style={ui.cardTitle}>No courses found</Text>
              <Text style={ui.cardText}>Try another search word or choose a different category.</Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : nextCursor ? (
            <View style={styles.footer}>
              <PrimaryButton title="Load More" variant="secondary" onPress={loadMore} />
            </View>
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { padding: 18, paddingBottom: 44, gap: 12 },
  column: { gap: 12 },
  header: { gap: 12, marginBottom: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  titleAccent: { color: colors.ember },
  titleIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 15 },
  chips: { gap: 8, paddingVertical: 2, paddingRight: 6 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  count: { color: colors.text, fontSize: 16, fontWeight: '800' },
  card: {
    flex: 1,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 10,
    gap: 5,
  },
  cardCategory: { color: colors.violet, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 2 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 19, minHeight: 38 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  price: { color: colors.ember, fontSize: 13.5, fontWeight: '800' },
  priceFree: { color: colors.success },
  cardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 999,
    paddingVertical: 9,
    marginTop: 4,
  },
  cardButtonText: { color: '#1A0B00', fontSize: 12.5, fontWeight: '800' },
  loader: { marginVertical: 28 },
  emptyCard: { alignItems: 'center', paddingVertical: 28, flex: 1 },
  footer: { marginTop: 4 },
});
