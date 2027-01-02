import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';

/** Quiz Submission Confirmation (page 72). */
export default function QuizSubmitConfirmScreen() {
  const router = useRouter();
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Submit Quiz?</Text>
        <Text style={ui.subheading}>After you submit, your score is final for this attempt.</Text>
        <InfoNote text="Go back to the quiz to review answers, then submit from there." />
        <PrimaryButton title="Back to Quiz" icon="arrow-back" onPress={() => router.push(`/quiz/${courseId}/attempt/${attemptId}`)} />
      </ScrollView>
    </Screen>
  );
}
