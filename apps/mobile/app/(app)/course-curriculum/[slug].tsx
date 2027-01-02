import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CourseArt } from '../../../components/course-art';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse } from '../../../lib/api';
import { colors, formatSeconds } from '../../../lib/theme';
import type { CourseDetail } from '../../../lib/types';

/** Course Curriculum Preview (page 42). */
export default function CourseCurriculumScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      setCourse(await getCourse(slug));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load this course.');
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
        ) : course ? (
          <>
            <Text style={ui.heading}>Curriculum</Text>
            <Text style={ui.subheading}>{course.title}</Text>
            <CourseArt title={course.title} height={110} icon="list" badge={course.category.name} badgeTone="purple" />
            {course.chapters.length === 0 ? (
              <EmptyState icon="layers-outline" title="No chapters yet" text="The curriculum is not published yet." />
            ) : (
              course.chapters.map((chapter, index) => (
                <View key={chapter.id} style={ui.card}>
                  <View style={styles.chapterHead}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.chapterTitle}>{chapter.title}</Text>
                  </View>
                  {chapter.lessons.map((lesson) => (
                    <View key={lesson.id} style={styles.lessonRow}>
                      <View style={[styles.lessonIcon, lesson.locked ? styles.locked : null]}>
                        <Ionicons name={lesson.locked ? 'lock-closed' : 'play'} size={13} color={lesson.locked ? colors.textMuted : colors.violet} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.lessonTitle} numberOfLines={2}>
                          {lesson.position}. {lesson.title}
                        </Text>
                        <Text style={ui.meta}>
                          {lesson.isPreview ? 'Preview' : lesson.locked ? 'Locked' : 'Open'}
                          {lesson.durationSeconds ? ` · ${formatSeconds(lesson.durationSeconds)}` : ''}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chapterHead: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 4 },
  badge: { width: 26, height: 26, borderRadius: 9, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  chapterTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800', flex: 1 },
  lessonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  lessonIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: 'rgba(167,139,250,0.14)', alignItems: 'center', justifyContent: 'center' },
  locked: { backgroundColor: colors.overlay },
  lessonTitle: { color: colors.text, fontSize: 13.5, fontWeight: '600', lineHeight: 19 },
});
