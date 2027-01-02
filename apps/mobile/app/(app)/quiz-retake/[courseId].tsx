import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';

/** Retake Quiz (page 76). */
export default function QuizRetakeScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Retake Quiz</Text>
        <Text style={ui.subheading}>Start a new attempt for this course quiz.</Text>
        <InfoNote text="Attempt limits still apply." />
        <PrimaryButton title="Start New Attempt" icon="refresh" onPress={() => router.push(`/quiz/${courseId}`)} />
      </ScrollView>
    </Screen>
  );
}
