import { useLocalSearchParams } from 'expo-router';
import { CourseListScreen } from '../../../components/course-list';
import { Screen } from '../../../components/ui';
import { listCategories } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

/** Category Details (page 34). */
export default function CategoryDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [name, setName] = useState<string | null>(null);
  const [description, setDescription] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listCategories()
      .then((items) => {
        const found = items.find((item) => item.slug === slug);
        if (active) {
          setName(found?.name ?? slug ?? 'Category');
          setDescription(found?.description ?? null);
        }
      })
      .catch(() => {
        if (active) setName(slug ?? 'Category');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator color={colors.ember} style={{ marginVertical: 60 }} />
      </Screen>
    );
  }

  return (
    <CourseListScreen
      title={name ?? 'Category'}
      accent="Courses"
      subtitle={description ?? 'Courses in this category, newest first.'}
      params={{ category: slug, sort: 'newest' }}
      emptyTitle="No courses in this category yet"
    />
  );
}
