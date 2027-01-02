import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../components/ui';
import { ApiError, listMyQuizResults } from '../../lib/api';
import { colors } from '../../lib/theme';
import type { QuizResultRow } from '../../lib/types';

/** My Quizzes (page 63). */
export default function MyQuizzesScreen() {
  const router = useRouter();
  const [results, setResults] = useState<QuizResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResults(await listMyQuizResults());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your quizzes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>My Quizzes</Text>
        <Text style={ui.subheading}>Your quiz attempts and scores.</Text>
        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : results.length === 0 ? (
          <EmptyState icon="help-buoy-outline" title="No quiz attempts yet" text="Start a quiz from one of your courses." actionLabel="My Courses" onAction={() => router.push('/my-courses')} />
        ) : (
          results.map((result) => (
            <Pressable
              key={result.attemptId}
              style={ui.card}
              onPress={() => router.push(`/quiz-results/${result.attemptId}`)}
              accessibilityRole="button"
            >
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={ui.cardTitle}>{result.quizTitle}</Text>
                  <Text style={ui.meta}>{result.courseTitle ?? 'Stand-alone quiz'}</Text>
                </View>
                <View style={[styles.badge, result.passed ? styles.pass : styles.fail]}>
                  <Text style={styles.badgeText}>{result.scorePercent}%</Text>
                </View>
              </View>
              <Text style={ui.meta}>
                {result.passed ? 'Passed' : 'Not passed'} · {new Date(result.startedAt).toLocaleDateString()}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pass: { backgroundColor: 'rgba(52,211,153,0.16)' },
  fail: { backgroundColor: 'rgba(248,113,113,0.16)' },
  badgeText: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
});
