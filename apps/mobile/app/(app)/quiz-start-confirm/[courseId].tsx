import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

/** Quiz Start Confirmation (page 66). */
export default function QuizStartConfirmScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Start Quiz?</Text>
        <Text style={ui.subheading}>Once started, the timer begins.</Text>
        <InfoNote text="You can resume an in-progress attempt later." />
        <PrimaryButton title="Start Now" icon="play" onPress={() => router.push(`/quiz/${courseId}`)} />
      </ScrollView>
    </Screen>
  );
}
