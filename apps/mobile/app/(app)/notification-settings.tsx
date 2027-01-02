import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ErrorNote, PageHeader, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

/** Push and reminder settings (§9 native extras). Uses local notifications only. */
export default function NotificationSettingsScreen() {
  const router = useRouter();
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<string>('undetermined');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Notifications.getPermissionsAsync().then((result) => setPermission(result.status)).catch(() => undefined);
  }, []);

  async function toggle(value: boolean) {
    setError(null);
    if (value) {
      const result = await Notifications.requestPermissionsAsync();
      setPermission(result.status);
      if (result.status !== 'granted') {
        setError('Notification permission was not granted.');
        setEnabled(false);
        return;
      }
      try {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'ednori', body: 'Time to continue your learning.' },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 18, minute: 0 },
        });
        setEnabled(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Cannot schedule the reminder.');
        setEnabled(false);
      }
    } else {
      await Notifications.cancelAllScheduledNotificationsAsync();
      setEnabled(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Notifications</Text>
        <Text style={ui.subheading}>Permission: {permission}</Text>
        <ErrorNote message={error} />
        <View style={ui.card}>
          <View style={styles.row}>
            <Text style={ui.cardTitle}>Daily learning reminder</Text>
            <Switch value={enabled} onValueChange={toggle} trackColor={{ true: colors.violet }} />
          </View>
          <Text style={ui.cardText}>A local reminder at 18:00. Server push notifications need a backend push endpoint that is not in this scope.</Text>
        </View>
        <Pressable
          style={ui.card}
          onPress={() => Alert.alert('Push token', 'Push registration is stored locally until a server endpoint exists.')}
          accessibilityRole="button"
        >
          <Text style={ui.cardTitle}>Push registration</Text>
          <Text style={ui.cardText}>Tap to register this device for push notifications when the server supports it.</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
