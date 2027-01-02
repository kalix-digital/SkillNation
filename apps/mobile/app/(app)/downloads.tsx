import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

type DownloadedFile = { name: string; uri: string; size: number | null };

/** Offline downloads (§9 native extras). Lists files saved in the app document directory. */
export default function DownloadsScreen() {
  const router = useRouter();
  const [files, setFiles] = useState<DownloadedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dir = FileSystem.documentDirectory ?? '';
      const entries = await FileSystem.readDirectoryAsync(dir);
      const mapped: DownloadedFile[] = [];
      for (const name of entries) {
        const info = await FileSystem.getInfoAsync(dir + name);
        mapped.push({ name, uri: dir + name, size: info.exists ? (info.size ?? null) : null });
      }
      setFiles(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot read downloads.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(file: DownloadedFile) {
    try {
      await FileSystem.deleteAsync(file.uri, { idempotent: true });
      await load();
    } catch (err) {
      Alert.alert('Cannot delete', err instanceof Error ? err.message : 'Try again.');
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Downloads</Text>
        <Text style={ui.subheading}>Files saved on this device for offline use.</Text>
        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : files.length === 0 ? (
          <EmptyState icon="download-outline" title="No downloads yet" text="Download lesson resources to use them offline." />
        ) : (
          files.map((file) => (
            <View key={file.uri} style={ui.card}>
              <View style={styles.row}>
                <Ionicons name="document-outline" size={20} color={colors.violet} />
                <View style={{ flex: 1 }}>
                  <Text style={ui.cardTitle} numberOfLines={2}>
                    {file.name}
                  </Text>
                  <Text style={ui.meta}>{file.size ? `${Math.round(file.size / 1024)} KB` : 'File'}</Text>
                </View>
                <Pressable onPress={() => remove(file)} accessibilityRole="button" hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
