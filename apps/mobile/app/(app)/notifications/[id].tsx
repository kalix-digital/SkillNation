import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';
import { ApiError, getMyNotification, markNotificationsRead } from '../../../lib/api';
import type { InAppNotification } from '../../../lib/types';

function iconFor(kind: string): React.ComponentProps<typeof Ionicons>['name'] {
  const k = kind.toLowerCase();
  if (k.includes('payment') || k.includes('order') || k.includes('refund')) return 'card-outline';
  if (k.includes('quiz')) return 'help-buoy-outline';
  if (k.includes('course') || k.includes('enrol')) return 'school-outline';
  if (k.includes('instructor')) return 'person-add-outline';
  if (k.includes('certificate')) return 'ribbon-outline';
  return 'notifications-outline';
}

/** Single notification detail. Opens full screen without the bottom tab bar. */
export default function NotificationDetailScreen({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [notification, setNotification] = useState<InAppNotification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [marked, setMarked] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const item = await getMyNotification(params.id);
        if (alive) {
          if (item) {
            setNotification(item);
            if (!item.readAt) {
              await markNotificationsRead([params.id]);
              setMarked(true);
            }
          } else {
            setError('Notification not found.');
          }
        }
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : 'Cannot load this notification.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [params.id]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <View style={ui.card}>
            <Text style={ui.cardTitle}>{error}</Text>
            <PrimaryButton title="Return to Notifications" onPress={() => router.back()} />
          </View>
        ) : notification ? (
          <View style={styles.detailCard}>
            <View style={styles.iconRow}>
              <View style={[styles.iconCircle, { backgroundColor: marked ? 'rgba(167,139,250,0.14)' : 'rgba(255,138,31,0.14)' }]}>
                <Ionicons name={iconFor(notification.kind)} size={24} color={marked ? colors.violet : colors.ember} />
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.kindBadge, { backgroundColor: marked ? 'rgba(167,139,250,0.14)' : 'rgba(255,138,31,0.14)' }]}>
                  {notification.kind}
                </Text>
                {marked && <Text style={styles.readTag}>Read</Text>}
              </View>
            </View>
            <Text style={styles.title}>{notification.title}</Text>
            {notification.body ? (
              <Text style={ui.cardText}>{notification.body}</Text>
            ) : null}
            <Text style={ui.meta}>{new Date(notification.createdAt).toLocaleString()}</Text>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginVertical: 40 },
  detailCard: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kindBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  readTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    color: colors.violet,
    backgroundColor: 'rgba(167,139,250,0.14)',
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', lineHeight: 26 },
});
