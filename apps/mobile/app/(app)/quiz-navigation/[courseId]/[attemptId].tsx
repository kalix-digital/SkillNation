import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';

/** Quiz Question Navigation (page 70). */
export default function QuizNavigationScreen() {
  const router = useRouter();
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Question Navigation</Text>
        <InfoNote text="Use the question numbers in the quiz runner to jump between questions." />
        <PrimaryButton title="Open Quiz" icon="arrow-forward" onPress={() => router.push(`/quiz/${courseId}/attempt/${attemptId}`)} />
      </ScrollView>
    </Screen>
  );
}
