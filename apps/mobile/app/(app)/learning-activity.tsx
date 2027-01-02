import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, InfoNote, PageHeader, Screen, styles as ui } from '../../components/ui';
import { ApiError, listEnrolments } from '../../lib/api';
import { colors } from '../../lib/theme';
import type { EnrolmentSummary } from '../../lib/types';

type Activity = { id: string; title: string; detail: string; at: string; icon: React.ComponentProps<typeof Ionicons>['name']; link: string };

/** Learning Activity (page 30): enrollment, progress and completion events from real data. */
export default function LearningActivityScreen() {
  const [items, setItems] = useState<EnrolmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await listEnrolments(60));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const events: Activity[] = [];
  for (const item of items.filter((row) => row.status !== 'cancelled')) {
    events.push({
      id: `${item.courseId}-enrolled`,
      title: 'Enrolled in a course',
      detail: item.title,
      at: item.enrolledAt,
      icon: 'book-outline',
      link: `/learning-dashboard/${item.courseId}`,
    });
    if (item.lastActivityAt) {
      events.push({
        id: `${item.courseId}-progress`,
        title: `Progress ${item.progress.percent}%`,
        detail: `${item.title} · ${item.progress.completedLessons} of ${item.progress.totalLessons} lessons`,
        at: item.lastActivityAt,
        icon: 'play-circle-outline',
        link: item.nextLesson ? `/learn/${item.courseId}/${item.nextLesson.id}` : `/learning-dashboard/${item.courseId}`,
      });
    }
    if (item.completedAt) {
      events.push({
        id: `${item.courseId}-completed`,
        title: 'Completed a course',
        detail: item.title,
        at: item.completedAt,
        icon: 'trophy-outline',
        link: `/learning-dashboard/${item.courseId}`,
      });
    }
  }
  const sorted = events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 30);
  const groups = new Map<string, Activity[]>();
  for (const event of sorted) {
    const key = new Date(event.at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <View style={styles.hero}>
          <Text style={styles.title}>
            Learning <Text style={styles.accent}>Activity</Text>
          </Text>
          <Text style={ui.subheading}>Your recent enrolments, progress and completed courses.</Text>
        </View>

        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : sorted.length === 0 && !error ? (
          <EmptyState
            icon="pulse-outline"
            title="No activity yet"
            text="Your course activity shows here when you enrol and learn."
          />
        ) : (
          [...groups.entries()].map(([label, list]) => (
            <View key={label} style={{ gap: 8 }}>
              <Text style={styles.dayLabel}>{label}</Text>
              {list.map((event) => (
                <Pressable
                  key={event.id}
                  onPress={() => undefined}
                  style={styles.row}
                  accessibilityRole="none"
                >
                  <View style={styles.iconWrap}>
                    <Ionicons name={event.icon} size={17} color={colors.violet} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.rowTitle}>{event.title}</Text>
                    <Text style={ui.meta} numberOfLines={2}>
                      {event.detail}
                    </Text>
                  </View>
                  <Text style={styles.time}>
                    {new Date(event.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))
        )}

        <InfoNote text="Lesson-by-lesson activity history is not stored on the server. This list uses the dates on your enrolments." />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 12 },
  hero: { gap: 6, marginTop: 2 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: colors.ember },
  loader: { marginVertical: 30 },
  dayLabel: { color: colors.ember, fontSize: 12.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { color: colors.text, fontSize: 13.5, fontWeight: '800' },
  time: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
});
