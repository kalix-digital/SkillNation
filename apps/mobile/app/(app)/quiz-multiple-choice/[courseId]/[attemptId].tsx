import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

/** Multiple Choice Quiz (page 67): runs through the shared attempt runner. */
export default function MultipleChoiceQuizScreen() {
  const router = useRouter();
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Multiple Choice Quiz</Text>
        <InfoNote text="Answer each question, then review and submit." />
        <PrimaryButton title="Open Quiz" icon="arrow-forward" onPress={() => router.push(`/quiz/${courseId}/attempt/${attemptId}`)} />
      </ScrollView>
    </Screen>
  );
}
