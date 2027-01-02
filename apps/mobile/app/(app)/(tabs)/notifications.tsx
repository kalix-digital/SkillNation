import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, listNotifications, markNotificationsRead } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { NotificationItem } from '../../../lib/types';

function iconFor(kind: string): React.ComponentProps<typeof Ionicons>['name'] {
  const k = kind.toLowerCase();
  if (k.includes('payment') || k.includes('order') || k.includes('refund')) return 'card-outline';
  if (k.includes('quiz')) return 'help-buoy-outline';
  if (k.includes('course') || k.includes('enrol')) return 'school-outline';
  if (k.includes('instructor')) return 'person-add-outline';
  if (k.includes('certificate')) return 'ribbon-outline';
  return 'notifications-outline';
}

function timeAgo(iso: string): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(then).toLocaleDateString();
}

/** Returns the path to open for a notification item.
 *
 * When the server linkPath points at a screen that exists in the mobile app, use it directly.
 * Otherwise open the notification detail screen so the learner still sees the notification.
 */
function knownMobilePath(linkPath: string | null, notificationId: string): string {
  if (!linkPath) return `/notifications/${notificationId}`;
  // If the server already gave us a notification detail route, use it.
  if (linkPath.startsWith('/notifications/')) return linkPath;
  // Server linkPaths are web paths like /learn/:courseId or /instructor/...
  // Only treat exact matches and a few known prefixes as safe to open on mobile.
  const known = new Set<string>([
    '/dashboard',
    '/explore',
    '/my-courses',
    '/profile',
    '/notifications',
    '/notification-settings',
    '/downloads',
    '/deep-links',
    '/courses',
    '/categories',
    '/search',
    '/learning-stats',
    '/continue-learning',
    '/learning-goals',
    '/learning-calendar',
    '/learning-activity',
    '/my-quizzes',
    '/quiz-history',
    '/saved-courses',
    '/recently-viewed',
    '/popular-courses',
    '/featured-courses',
    '/recommended-courses',
  ]);
  if (known.has(linkPath)) return linkPath;
  if (linkPath.startsWith('/learn/')) return '/my-courses';
  if (linkPath.startsWith('/course/')) return linkPath;
  if (linkPath.startsWith('/quiz/')) return '/my-quizzes';
  if (linkPath.startsWith('/quiz-link/')) return '/my-quizzes';
  // Unknown linkPath: show the notification detail instead of an unmatched route.
  return `/notifications/${notificationId}`;
}

/** Notification Center tab: real in-app notifications with read state. */
export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const page = await listNotifications(50);
      setItems(page.items);
      setUnread(page.unreadCount);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function markRead(id: string): Promise<void> {
    try {
      await markNotificationsRead([id]);
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, readAt: new Date().toISOString() } : item)));
      setUnread((n) => Math.max(0, n - 1));
    } catch {
      // The next refresh corrects the read state.
    }
  }

  async function markAll(): Promise<void> {
    setBusy(true);
    try {
      await markNotificationsRead();
      setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setUnread(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot update your notifications.');
    } finally {
      setBusy(false);
    }
  }

  const shown = onlyUnread ? items.filter((item) => !item.readAt) : items;

  return (
    <Screen>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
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
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>
                Notifi<Text style={styles.accent}>cations</Text>
              </Text>
              {unread > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread} unread</Text>
                </View>
              ) : null}
            </View>
            <Text style={ui.subheading}>Course, quiz and account updates from ednori.</Text>
            <View style={styles.filterRow}>
              <Pressable
                onPress={() => setOnlyUnread(false)}
                style={[styles.filter, !onlyUnread ? styles.filterActive : null]}
                accessibilityRole="button"
              >
                <Text style={[styles.filterText, !onlyUnread ? styles.filterTextActive : null]}>All</Text>
              </Pressable>
              <Pressable
                onPress={() => setOnlyUnread(true)}
                style={[styles.filter, onlyUnread ? styles.filterActive : null]}
                accessibilityRole="button"
              >
                <Text style={[styles.filterText, onlyUnread ? styles.filterTextActive : null]}>Unread</Text>
              </Pressable>
              {unread > 0 ? (
                <Pressable onPress={() => void markAll()} disabled={busy} style={styles.markAll} accessibilityRole="button">
                  <Text style={styles.markAllText}>{busy ? 'Saving…' : 'Mark all as read'}</Text>
                </Pressable>
              ) : null}
            </View>
            <ErrorNote message={error} />
          </View>
        }
        renderItem={({ item }) => {
          const isUnread = !item.readAt;
          return (
            <Pressable
              onPress={() => {
                if (isUnread) void markRead(item.id);
                const target = knownMobilePath(item.linkPath, item.id);
                router.push(target);
              }}
              style={[styles.item, isUnread ? styles.itemUnread : null]}
              accessibilityRole="button"
            >
              <View style={[styles.itemIcon, isUnread ? styles.itemIconUnread : null]}>
                <Ionicons name={iconFor(item.kind)} size={19} color={isUnread ? colors.ember : colors.violet} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                {item.body ? (
                  <Text style={ui.cardText} numberOfLines={3}>
                    {item.body}
                  </Text>
                ) : null}
                <Text style={ui.meta}>{timeAgo(item.createdAt)}</Text>
              </View>
              {isUnread ? <View style={styles.dot} /> : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : !error && items.length === 0 ? (
            <EmptyState
              icon="notifications-off-outline"
              title={onlyUnread ? 'No unread notifications' : 'No notifications yet'}
              text="Updates about your courses and quizzes will show here."
              actionLabel="Go to Home"
              onAction={() => router.push('/dashboard')}
            />
          ) : (
            <PrimaryButton title="Try Again" variant="secondary" onPress={() => void load()} />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 10 },
  header: { gap: 10, marginBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: colors.ember },
  badge: {
    backgroundColor: 'rgba(255,138,31,0.14)',
    borderColor: 'rgba(255,138,31,0.4)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { color: colors.ember, fontSize: 11.5, fontWeight: '800' },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  filter: {
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 15,
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
  },
  filterActive: { backgroundColor: 'rgba(124,58,237,0.3)', borderColor: colors.violet },
  filterText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  filterTextActive: { color: colors.text, fontWeight: '800' },
  markAll: { marginLeft: 'auto', paddingVertical: 8 },
  markAllText: { color: colors.ember, fontSize: 12.5, fontWeight: '800' },
  loader: { marginVertical: 36 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
  },
  itemUnread: { borderColor: 'rgba(255,138,31,0.35)' },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIconUnread: { backgroundColor: 'rgba(255,138,31,0.14)' },
  itemTitle: { color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 19 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ember, marginTop: 5 },
});
