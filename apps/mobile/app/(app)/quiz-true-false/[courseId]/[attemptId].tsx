import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';

/** True or False Quiz (page 68): shared attempt runner supports this question type. */
export default function TrueFalseQuizScreen() {
  const router = useRouter();
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>True or False Quiz</Text>
        <InfoNote text="True/false questions are answered in the quiz runner." />
        <PrimaryButton title="Open Quiz" icon="arrow-forward" onPress={() => router.push(`/quiz/${courseId}/attempt/${attemptId}`)} />
      </ScrollView>
    </Screen>
  );
}
