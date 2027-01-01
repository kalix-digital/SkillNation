import { useLocalSearchParams } from 'expo-router';
import { QuizAttemptRunner } from '../../../../../components/quiz-attempt';

/** Stand-alone quiz link attempt (SN-QZ-001 Phase 2 link, mobile). */
export default function QuizLinkAttemptScreen() {
  const { token, attemptId } = useLocalSearchParams<{ token: string; attemptId: string }>();
  return (
    <QuizAttemptRunner
      attemptId={attemptId ?? ''}
      backHref={`/quiz-link/${token ?? ''}`}
      resultBackHref={`/quiz-link/${token ?? ''}`}
      resultBackLabel="Back to quiz link"
    />
  );
}
