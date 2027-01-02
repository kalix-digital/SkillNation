import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

/** Full-Screen Video Player (page 59). Mobile uses the inline player; this page links to it. */
export default function FullscreenVideoScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Full-Screen Video</Text>
        <Text style={ui.subheading}>Use the expand control in the lesson player for full screen.</Text>
        <InfoNote text="The video player opens in full screen from the lesson view on supported devices." />
        <PrimaryButton title="Open Lesson Player" icon="videocam-outline" onPress={() => router.push(`/learn/${courseId}/${lessonId}`)} />
      </ScrollView>
    </Screen>
  );
}
