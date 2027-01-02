import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../components/brand';
import { ErrorNote, InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { listCategories } from '../../lib/api';
import { setInterests } from '../../lib/preferences';
import { colors } from '../../lib/theme';
import type { Category } from '../../lib/types';

/** Select Learning Interests (page 18). Saved on the device only; the server has no interests API yet. */
export default function InterestsScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => {
        if (active) setError('Cannot load the categories. You can pick interests later.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggle(slug: string): void {
    setSelected((prev) => (prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]));
  }

  async function finish(): Promise<void> {
    await setInterests(selected);
    router.push('/registration-success');
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <RoundButton icon="arrow-back" label="Go back" onPress={() => router.back()} />
          <Logo size="sm" />
          <Text style={styles.skip} onPress={() => void finish()}>
            Skip
          </Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.title}>
            Select Learning{'\n'}
            <Text style={styles.accent}>Interests</Text>
          </Text>
          <Text style={ui.subheading}>Choose the subjects you want to learn. Your dashboard will suggest courses from them.</Text>
        </View>

        <InfoNote text="Interests are saved on this device only for now. The server does not store them yet." />
        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : (
          <View style={styles.grid}>
            {categories.map((item) => {
              const active = selected.includes(item.slug);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggle(item.slug)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                  style={[styles.card, active ? styles.cardActive : null]}
                >
                  {active ? (
                    <LinearGradient colors={['#7C3AED', '#5B21B6']} style={styles.iconWrap}>
                      <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                    </LinearGradient>
                  ) : (
                    <View style={[styles.iconWrap, styles.iconIdle]}>
                      <Ionicons name="book-outline" size={18} color={colors.violet} />
                    </View>
                  )}
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <PrimaryButton
          title={selected.length > 0 ? `Continue (${selected.length} selected)` : 'Continue'}
          icon="arrow-forward"
          onPress={() => void finish()}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, paddingBottom: 44, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  skip: { color: colors.textSecondary, fontSize: 14, fontWeight: '700', minWidth: 42, textAlign: 'right' },
  hero: { gap: 6 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', lineHeight: 36, letterSpacing: -0.7 },
  accent: { color: colors.ember },
  loader: { marginVertical: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
  },
  cardActive: { borderColor: colors.violet, backgroundColor: 'rgba(124,58,237,0.18)' },
  iconWrap: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconIdle: { backgroundColor: 'rgba(167,139,250,0.14)' },
  cardTitle: { color: colors.text, fontSize: 13.5, fontWeight: '700', flex: 1 },
});
