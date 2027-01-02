import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse, listEnrolments } from '../../../lib/api';
import { colors, formatSeconds } from '../../../lib/theme';
import type { CourseDetail, EnrolmentSummary } from '../../../lib/types';

/** Course Curriculum (page 53) inside the learning environment. */
export default function CurriculumScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const [enrolment, setEnrolment] = useState<EnrolmentSummary | null>(null);
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listEnrolments(100);
      const found = items.find((item) => item.courseId === courseId) ?? null;
      setEnrolment(found);
      if (found) setCourse(await getCourse(found.slug));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load the curriculum.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Curriculum</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : !course ? (
          <EmptyState icon="layers-outline" title="Not enrolled" text="Enrol in this course to view its curriculum." />
        ) : (
          <>
            <Text style={ui.subheading}>{course.title}</Text>
            {course.chapters.map((chapter, index) => (
              <View key={chapter.id} style={ui.card}>
                <Text style={styles.chapter}>{index + 1}. {chapter.title}</Text>
                {chapter.lessons.map((lesson) => (
                  <Pressable
                    key={lesson.id}
                    style={styles.lesson}
                    disabled={lesson.locked}
                    onPress={() => router.push(`/learn/${courseId}/${lesson.id}`)}
                    accessibilityRole={lesson.locked ? undefined : 'button'}
                  >
                    <Ionicons name={lesson.locked ? 'lock-closed' : 'play-circle-outline'} size={16} color={lesson.locked ? colors.textMuted : colors.violet} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lessonTitle} numberOfLines={2}>{lesson.title}</Text>
                      <Text style={ui.meta}>
                        {lesson.isPreview ? 'Preview' : lesson.locked ? 'Locked' : 'Open'}
                        {lesson.durationSeconds ? ` · ${formatSeconds(lesson.durationSeconds)}` : ''}
                      </Text>
                    </View>
                    {!lesson.locked ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
                  </Pressable>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chapter: { color: colors.text, fontSize: 15.5, fontWeight: '800', marginBottom: 4 },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  lessonTitle: { color: colors.text, fontSize: 13.5, fontWeight: '600', lineHeight: 19 },
});
