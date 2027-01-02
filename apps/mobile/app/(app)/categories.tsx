import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, PageHeader, Screen, styles as ui } from '../../components/ui';
import { ApiError, listCategories } from '../../lib/api';
import { colors } from '../../lib/theme';
import type { Category } from '../../lib/types';

/** Course Categories (page 33). */
export default function CategoriesScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await listCategories());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Categories</Text>
        <Text style={ui.subheading}>Browse courses by subject area.</Text>
        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : categories.length === 0 ? (
          <View style={ui.card}>
            <Text style={ui.cardText}>No categories are published yet.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {categories.map((category) => (
              <Pressable
                key={category.id}
                style={styles.card}
                onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: category.slug } })}
                accessibilityRole="button"
              >
                <View style={styles.icon}>
                  <Ionicons name="folder-outline" size={22} color={colors.violet} />
                </View>
                <Text style={styles.name} numberOfLines={2}>
                  {category.name}
                </Text>
                {category.description ? (
                  <Text style={styles.desc} numberOfLines={2}>
                    {category.description}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '48%',
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 6,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 18 },
  desc: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
});
