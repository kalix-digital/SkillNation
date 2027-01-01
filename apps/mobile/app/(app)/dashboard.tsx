import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, listEnrolments } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { EnrolmentSummary } from '../../lib/types';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

function formatDuration(minutes: number | null): string {
  if (!minutes) return '';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export default function DashboardScreen() {
  const router = useRouter();
  const { me, session, signOut } = useAuth();
  const [enrolments, setEnrolments] = useState<EnrolmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setEnrolments(await listEnrolments(50));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'unauthenticated') {
        await signOut();
        router.replace('/login');
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Cannot load your courses.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, signOut]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Stand-alone quiz links: accept a full link or the token itself.
  function openQuizLink(): void {
    setLinkError(null);
    let value = linkInput.trim();
    const marker = value.includes('/quiz-link/') ? '/quiz-link/' : value.includes('/quiz/') ? '/quiz/' : null;
    if (marker) {
      value = value.slice(value.indexOf(marker) + marker.length).split(/[?#/]/)[0] ?? '';
    }
    if (!/^[a-z0-9]{20,64}$/.test(value)) {
      setLinkError('Paste the full quiz link or its token.');
      return;
    }
    setLinkInput('');
    router.push(`/quiz-link/${value}`);
  }

  const active = enrolments.filter((item) => item.status !== 'cancelled');
  const completed = active.filter((item) => item.status === 'completed').length;
  const lessonsDone = active.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const name = (me?.actor.displayName || '').trim().split(/\s+/)[0] || session?.actor.email || 'there';

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={ui.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={colors.ember}
          />
        }
      >
        <View style={styles.header}>
          <Text style={ui.heading}>Hello, {name}</Text>
          <Text style={ui.subheading}>Keep going. Your next lesson is waiting.</Text>
        </View>

        <ErrorNote message={error} />

        <View style={styles.stats}>
          <View style={[ui.card, styles.stat]}>
            <Text style={styles.statValue}>{active.length}</Text>
            <Text style={ui.meta}>Enrolled</Text>
          </View>
          <View style={[ui.card, styles.stat]}>
            <Text style={styles.statValue}>{completed}</Text>
            <Text style={ui.meta}>Completed</Text>
          </View>
          <View style={[ui.card, styles.stat]}>
            <Text style={styles.statValue}>{lessonsDone}</Text>
            <Text style={ui.meta}>Lessons done</Text>
          </View>
        </View>

        <View style={ui.card}>
          <Text style={ui.cardTitle}>Have a quiz link?</Text>
          <Text style={ui.cardText}>Paste the link your instructor shared, or its token.</Text>
          <Field
            label="Quiz link"
            value={linkInput}
            onChangeText={setLinkInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://…/quiz/… or the token"
          />
          <ErrorNote message={linkError} />
          <PrimaryButton title="Open quiz link" onPress={openQuizLink} />
        </View>

        <Text style={ui.sectionTitle}>My Courses</Text>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : active.length === 0 ? (
          <View style={ui.card}>
            <Text style={ui.cardTitle}>You have not enrolled in a course yet</Text>
            <Text style={ui.cardText}>Free courses let you start learning right away and track your progress.</Text>
            <View style={styles.spacer} />
            <PrimaryButton title="Browse courses" onPress={() => router.push('/courses')} />
          </View>
        ) : (
          active.map((item) => {
            const badge =
              item.status === 'completed'
                ? 'Completed'
                : item.progress.percent > 0
                  ? 'In progress'
                  : 'Not started';
            return (
              <Pressable
                key={item.courseId}
                style={ui.card}
                onPress={() => router.push(`/course/${item.slug}`)}
                accessibilityRole="button"
              >
                <View style={ui.row}>
                  <Text style={ui.meta}>{badge}</Text>
                  {item.durationMinutes ? <Text style={ui.meta}>· {formatDuration(item.durationMinutes)}</Text> : null}
                </View>
                <Text style={ui.cardTitle}>{item.title}</Text>
                <Text style={ui.cardText}>
                  {item.progress.completedLessons} of {item.progress.totalLessons} lessons ·{' '}
                  {item.progress.percent}%
                </Text>
                <View style={ui.progressTrack}>
                  <View style={[ui.progressFill, { width: `${Math.min(100, Math.max(0, item.progress.percent))}%` }]} />
                </View>
              </Pressable>
            );
          })
        )}

        <PrimaryButton title="Sign out" variant="secondary" onPress={() => void signOut()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginTop: 8 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 2 },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '800' },
  loader: { marginVertical: 24 },
  spacer: { height: 8 },
});
