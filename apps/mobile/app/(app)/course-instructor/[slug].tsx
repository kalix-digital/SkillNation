import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse, getInstructor } from '../../../lib/api';
import { colors, gradients } from '../../../lib/theme';
import type { PublicInstructorProfile } from '../../../lib/types';

/** Course Instructor Profile (page 43). */
export default function CourseInstructorScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [profile, setProfile] = useState<PublicInstructorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const course = await getCourse(slug);
      if (!course.instructor?.slug) throw new ApiError(404, 'not_found', 'Instructor profile is not available.');
      setProfile(await getInstructor(course.instructor.slug));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load the instructor.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : profile ? (
          <>
            <View style={styles.hero}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={30} color="#FFFFFF" />
              </View>
              <Text style={ui.heading}>{profile.displayName}</Text>
              {profile.headline ? <Text style={ui.subheading}>{profile.headline}</Text> : null}
              <Text style={ui.meta}>{profile.learners} learners</Text>
            </View>
            {profile.biography ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>About</Text>
                <Text style={ui.cardText}>{profile.biography}</Text>
              </View>
            ) : null}
            {profile.expertise.length > 0 ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Expertise</Text>
                <View style={styles.wrap}>
                  {profile.expertise.map((item) => (
                    <View key={item} style={styles.chip}>
                      <Text style={styles.chipText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Courses</Text>
              {profile.courses.map((course) => (
                <Pressable
                  key={course.slug}
                  style={styles.courseRow}
                  onPress={() => router.push(`/course/${course.slug}`)}
                  accessibilityRole="button"
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.courseTitle}>{course.title}</Text>
                    <Text style={ui.meta}>{course.lessonCount} lessons</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: 'rgba(167,139,250,0.14)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { color: colors.violet, fontSize: 12.5, fontWeight: '700' },
  courseRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  courseTitle: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
});
