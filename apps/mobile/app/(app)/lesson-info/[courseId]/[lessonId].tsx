import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { ApiError, getLesson } from '../../../../lib/api';
import { colors } from '../../../../lib/theme';
import type { LessonPayload } from '../../../../lib/types';

/** Lesson Information (page 58). */
export default function LessonInfoScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  const [payload, setPayload] = useState<LessonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId || !lessonId) return;
    setLoading(true);
    setError(null);
    try {
      setPayload(await getLesson(courseId, lessonId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load lesson details.');
    } finally {
      setLoading(false);
    }
  }, [courseId, lessonId]);

  useEffect(() => {
    void load();
  }, [load]);

  const lesson = payload?.lesson;

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Lesson Information</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : lesson ? (
          <>
            <Text style={ui.subheading}>{lesson.title}</Text>
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Type</Text>
              <Text style={ui.cardText}>{lesson.type}</Text>
              {lesson.durationSeconds ? (
                <>
                  <Text style={ui.cardTitle}>Duration</Text>
                  <Text style={ui.cardText}>{Math.round(lesson.durationSeconds / 60)} minutes</Text>
                </>
              ) : null}
            </View>
            {lesson.body ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>About</Text>
                <Text style={ui.cardText}>{lesson.body.slice(0, 500)}</Text>
              </View>
            ) : null}
            <PrimaryButton title="Open Lesson" onPress={() => router.push(`/learn/${courseId}/${lessonId}`)} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
