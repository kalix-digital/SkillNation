import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

/** Quiz Instructions (page 65). */
export default function QuizInstructionsScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <Text style={ui.heading}>Quiz Instructions</Text>
        <Text style={ui.subheading}>Read the rules before you start.</Text>
        <InfoNote text="Time limit, pass mark and attempt rules are shown on the quiz page." />
        <PrimaryButton title="Continue to Quiz" icon="arrow-forward" onPress={() => router.push(`/quiz/${courseId}`)} />
      </ScrollView>
    </Screen>
  );
}
