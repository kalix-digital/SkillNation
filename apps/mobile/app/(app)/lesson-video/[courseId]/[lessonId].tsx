import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

/** Video Lesson Player (page 54): opens the full lesson view, which plays the video inline. */
export default function VideoLessonScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Video Lesson</Text>
        <Text style={ui.subheading}>The video plays inside the lesson view.</Text>
        <InfoNote text="Open the lesson to watch the video and track your progress." />
        <PrimaryButton title="Open Lesson" icon="play" onPress={() => router.push(`/learn/${courseId}/${lessonId}`)} />
      </ScrollView>
    </Screen>
  );
}
