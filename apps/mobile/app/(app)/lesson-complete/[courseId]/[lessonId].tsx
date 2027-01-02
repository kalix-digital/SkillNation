import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { ApiError, completeLesson } from '../../../../lib/api';
import { colors } from '../../../../lib/theme';

/** Lesson Completion (page 60). */
export default function LessonCompleteScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const complete = useCallback(async () => {
    if (!courseId || !lessonId) return;
    setBusy(true);
    setError(null);
    try {
      await completeLesson(courseId, lessonId);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot save completion.');
    } finally {
      setBusy(false);
    }
  }, [courseId, lessonId]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Lesson Completion</Text>
        {done ? (
          <>
            <Text style={ui.subheading}>Lesson marked as complete.</Text>
            <PrimaryButton title="Back to Course" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Text style={ui.subheading}>Mark this lesson as complete.</Text>
            <ErrorNote message={error} />
            <PrimaryButton title="Mark Complete" icon="checkmark-circle-outline" onPress={complete} loading={busy} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
