import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import * as FileSystem from 'expo-file-system';
import { ApiError, getLesson, getLessonResource } from '../../../../lib/api';
import { colors } from '../../../../lib/theme';
import type { LessonPayload } from '../../../../lib/types';

/** Lesson Resources (page 57). */
export default function LessonResourcesScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  const [payload, setPayload] = useState<LessonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId || !lessonId) return;
    setLoading(true);
    setError(null);
    try {
      setPayload(await getLesson(courseId, lessonId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load resources.');
    } finally {
      setLoading(false);
    }
  }, [courseId, lessonId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openResource(resourceId: string, name: string) {
    if (!courseId || !lessonId) return;
    setOpening(resourceId);
    try {
      const link = await getLessonResource(courseId, lessonId);
      const target = `${FileSystem.documentDirectory ?? ''}${name.replace(/[^a-z0-9._-]/gi, '_')}`;
      await FileSystem.downloadAsync(link.url, target);
      Alert.alert('Downloaded', `${name} is saved for offline use.`);
    } catch (err) {
      Alert.alert('Cannot download', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setOpening(null);
    }
  }

  const resources = payload?.lesson.resources ?? [];

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Lesson Resources</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : resources.length === 0 ? (
          <EmptyState icon="folder-open-outline" title="No resources" text="This lesson has no downloadable files." />
        ) : (
          resources.map((resource) => (
            <Pressable key={resource.id} style={ui.card} onPress={() => openResource(resource.id, resource.name)} accessibilityRole="button">
              <Text style={ui.cardTitle}>{resource.name}</Text>
              <Text style={ui.meta}>{resource.sizeBytes ? `${Math.round(resource.sizeBytes / 1024)} KB` : 'File'}</Text>
              {opening === resource.id ? <ActivityIndicator color={colors.ember} /> : null}
            </Pressable>
          ))
        )}
        <PrimaryButton title="Open Lesson" variant="secondary" onPress={() => router.push(`/learn/${courseId}/${lessonId}`)} />
      </ScrollView>
    </Screen>
  );
}
