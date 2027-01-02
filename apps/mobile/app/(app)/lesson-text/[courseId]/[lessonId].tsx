import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

/** Text Lesson Viewer (page 55). */
export default function TextLessonScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Text Lesson</Text>
        <Text style={ui.subheading}>Read the lesson content in the lesson view.</Text>
        <InfoNote text="The full text, resources and progress controls are in the lesson view." />
        <PrimaryButton title="Open Lesson" icon="document-text-outline" onPress={() => router.push(`/learn/${courseId}/${lessonId}`)} />
      </ScrollView>
    </Screen>
  );
}
