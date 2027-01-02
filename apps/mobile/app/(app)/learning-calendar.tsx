import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, InfoNote, PageHeader, Screen, styles as ui } from '../../components/ui';
import { ApiError, listEnrolments } from '../../lib/api';
import { colors } from '../../lib/theme';
import type { EnrolmentSummary } from '../../lib/types';

type Day = { key: string; label: string; items: { title: string; detail: string }[] };

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Learning Calendar (page 29): days with real learning activity from the learner's enrolments. */
export default function LearningCalendarScreen() {
  const [items, setItems] = useState<EnrolmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await listEnrolments(60));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your enrolments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = items.filter((item) => item.status !== 'cancelled');
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const firstWeekday = monthStart.getDay();
  const activeDays = new Set<string>();
  for (const item of active) {
    if (item.lastActivityAt) activeDays.add(dayKey(new Date(item.lastActivityAt)));
    if (item.completedAt) activeDays.add(dayKey(new Date(item.completedAt)));
    activeDays.add(dayKey(new Date(item.enrolledAt)));
  }

  const byDay = new Map<string, { title: string; detail: string }[]>();
  for (const item of active) {
    const events: [string | null, string][] = [
      [item.enrolledAt, 'Enrolled'],
      [item.lastActivityAt, `Last activity · ${item.progress.percent}% complete`],
      [item.completedAt, 'Completed'],
    ];
    for (const [iso, detail] of events) {
      if (!iso) continue;
      const key = dayKey(new Date(iso));
      const list = byDay.get(key) ?? [];
      if (!list.some((entry) => entry.title === item.title && entry.detail === detail)) {
        list.push({ title: item.title, detail });
      }
      byDay.set(key, list);
    }
  }
  const days: Day[] = [...byDay.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 14)
    .map(([key, list]) => ({
      key,
      label: new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
      items: list,
    }));

  const cells: { day: number; key: string; has: boolean; today: boolean }[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), day);
    const key = dayKey(date);
    cells.push({ day, key, has: activeDays.has(key), today: key === dayKey(today) });
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <View style={styles.hero}>
          <Text style={styles.title}>
            Learning <Text style={styles.accent}>Calendar</Text>
          </Text>
          <Text style={ui.subheading}>See the days when you studied, enrolled or finished a course.</Text>
        </View>

        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : (
          <>
            <View style={ui.card}>
              <Text style={ui.cardTitle}>
                {today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </Text>
              <View style={styles.weekdays}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, index) => (
                  <Text key={`${label}-${index}`} style={styles.weekday}>
                    {label}
                  </Text>
                ))}
              </View>
              <View style={styles.grid}>
                {Array.from({ length: firstWeekday }).map((_, index) => (
                  <View key={`blank-${index}`} style={styles.cell} />
                ))}
                {cells.map((cell) => (
                  <View
                    key={cell.key}
                    style={[styles.cell, cell.has ? styles.cellActive : null, cell.today ? styles.cellToday : null]}
                  >
                    <Text style={[styles.cellText, cell.has ? styles.cellTextActive : null]}>{cell.day}</Text>
                  </View>
                ))}
              </View>
              <Text style={ui.meta}>Highlighted days have at least one enrolled course event.</Text>
            </View>

            <Text style={ui.sectionTitle}>Recent Activity Days</Text>
            {days.length === 0 ? (
              <EmptyState icon="calendar-outline" title="No activity in this month yet" text="Enrol in a course and start a lesson to mark a day." />
            ) : (
              days.map((day) => (
                <View key={day.key} style={ui.card}>
                  <Text style={styles.dayLabel}>{day.label}</Text>
                  {day.items.map((entry, index) => (
                    <View key={`${entry.title}-${index}`} style={styles.entryRow}>
                      <View style={styles.dot} />
                      <Text style={[ui.cardText, { flex: 1 }]} numberOfLines={2}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>{entry.title}</Text> — {entry.detail}
                      </Text>
                    </View>
                  ))}
                </View>
              ))
            )}

            <InfoNote text="A planned study schedule is not on the server yet. This calendar shows real enrolment and progress dates only." />
          </>
        )}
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
  weekdays: { flexDirection: 'row', marginTop: 4 },
  weekday: { flex: 1, textAlign: 'center', color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  cellActive: { backgroundColor: 'rgba(124,58,237,0.35)' },
  cellToday: { borderWidth: 1, borderColor: colors.ember },
  cellText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  cellTextActive: { color: colors.text, fontWeight: '800' },
  dayLabel: { color: colors.ember, fontSize: 13, fontWeight: '800' },
  entryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.violet, marginTop: 6 },
});
