import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';

/** Multiple Selection Quiz (page 69). */
export default function MultiSelectQuizScreen() {
  const router = useRouter();
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Multiple Selection</Text>
        <InfoNote text="Multiple-selection questions are answered in the quiz runner." />
        <PrimaryButton title="Open Quiz" icon="arrow-forward" onPress={() => router.push(`/quiz/${courseId}/attempt/${attemptId}`)} />
      </ScrollView>
    </Screen>
  );
}
