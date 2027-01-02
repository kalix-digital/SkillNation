import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

/** Image Lesson Viewer (page 56). */
export default function ImageLessonScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Image Lesson</Text>
        <Text style={ui.subheading}>View the image and notes in the lesson view.</Text>
        <InfoNote text="The full image, notes and progress controls are in the lesson view." />
        <PrimaryButton title="Open Lesson" icon="image-outline" onPress={() => router.push(`/learn/${courseId}/${lessonId}`)} />
      </ScrollView>
    </Screen>
  );
}
