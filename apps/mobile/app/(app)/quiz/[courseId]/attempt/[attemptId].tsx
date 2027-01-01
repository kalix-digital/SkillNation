import { useLocalSearchParams } from 'expo-router';
import { QuizAttemptRunner } from '../../../../../components/quiz-attempt';

/** Course quiz attempt (SN-QZ-001 Phase 3). */
export default function QuizAttemptScreen() {
  const { courseId, attemptId } = useLocalSearchParams<{ courseId: string; attemptId: string }>();
  return (
    <QuizAttemptRunner
      attemptId={attemptId ?? ''}
      backHref={`/quiz/${courseId ?? ''}`}
      resultBackHref={`/quiz/${courseId ?? ''}`}
      resultBackLabel="Back to course quiz"
    />
  );
}
