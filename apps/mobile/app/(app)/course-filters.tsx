import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip, InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { listCategories } from '../../lib/api';
import { colors } from '../../lib/theme';
import type { Category } from '../../lib/types';

type Price = 'all' | 'free' | 'paid';
type Sort = 'newest' | 'popular' | 'price_asc' | 'price_desc';

/** Course Filters (page 37). Applies filters by navigating to the real course list. */
export default function CourseFiltersScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<string>('');
  const [price, setPrice] = useState<Price>('all');
  const [sort, setSort] = useState<Sort>('newest');

  useEffect(() => {
    listCategories().then(setCategories).catch(() => undefined);
  }, []);

  function apply() {
    const params: Record<string, string> = {};
    if (category) params.category = category;
    if (price !== 'all') params.price = price;
    if (sort !== 'newest') params.sort = sort;
    router.push({ pathname: '/courses', params });
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Filters</Text>
        <Text style={ui.subheading}>Choose filters, then apply them to the course list.</Text>
        <InfoNote text="Level and rating filters are not available on the server yet. Category, price and sort work now." />

        <View style={ui.card}>
          <Text style={ui.cardTitle}>Category</Text>
          <View style={styles.wrap}>
            <Chip label="All" active={category === ''} onPress={() => setCategory('')} />
            {categories.map((item) => (
              <Chip key={item.id} label={item.name} active={category === item.slug} onPress={() => setCategory(item.slug)} />
            ))}
          </View>
        </View>

        <View style={ui.card}>
          <Text style={ui.cardTitle}>Price</Text>
          <View style={styles.wrap}>
            {([
              ['all', 'All'],
              ['free', 'Free'],
              ['paid', 'Paid'],
            ] as const).map(([value, label]) => (
              <Chip key={value} label={label} active={price === value} onPress={() => setPrice(value)} />
            ))}
          </View>
        </View>

        <View style={ui.card}>
          <Text style={ui.cardTitle}>Sort by</Text>
          <View style={styles.wrap}>
            {([
              ['newest', 'Newest'],
              ['popular', 'Popular'],
              ['price_asc', 'Price: low to high'],
              ['price_desc', 'Price: high to low'],
            ] as const).map(([value, label]) => (
              <Chip key={value} label={label} active={sort === value} onPress={() => setSort(value)} />
            ))}
          </View>
        </View>

        <PrimaryButton title="Apply Filters" icon="checkmark-circle-outline" onPress={apply} />
        <PrimaryButton
          title="Reset"
          variant="secondary"
          onPress={() => {
            setCategory('');
            setPrice('all');
            setSort('newest');
          }}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
