import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

const GOALS_KEY = 'ednori.weeklyGoalMinutes';
const OPTIONS = [
  { minutes: 60, label: 'Casual', text: 'About 15 minutes a day' },
  { minutes: 150, label: 'Regular', text: 'About 30 minutes a day' },
  { minutes: 300, label: 'Focused', text: 'About 1 hour a day' },
  { minutes: 600, label: 'Intense', text: 'About 2 hours a day' },
];

/** Learning Goals (page 28). Saved on the device only; the server has no goals endpoint yet. */
export default function LearningGoalsScreen() {
  const [selected, setSelected] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(GOALS_KEY)
      .then((value) => {
        const minutes = Number(value);
        if (OPTIONS.some((item) => item.minutes === minutes)) setSelected(minutes);
      })
      .catch(() => undefined);
  }, []);

  async function save(): Promise<void> {
    setError(null);
    if (selected === null) {
      setError('Choose a weekly goal first.');
      return;
    }
    try {
      await SecureStore.setItemAsync(GOALS_KEY, String(selected));
      setSaved(true);
    } catch {
      setError('Cannot save the goal on this device.');
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <View style={styles.hero}>
          <Text style={styles.title}>
            Learning <Text style={styles.accent}>Goals</Text>
          </Text>
          <Text style={ui.subheading}>Set a weekly target that fits your routine.</Text>
        </View>

        <InfoNote text="Goals are saved on this device only for now. Weekly progress is not tracked on the server yet." />
        <ErrorNote message={error} />

        {OPTIONS.map((option) => {
          const active = option.minutes === selected;
          return (
            <Pressable
              key={option.minutes}
              onPress={() => {
                setSelected(option.minutes);
                setSaved(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={[styles.option, active ? styles.optionActive : null]}
            >
              <View style={styles.optionIcon}>
                <Ionicons name="time-outline" size={19} color={active ? colors.ember : colors.violet} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>{option.label}</Text>
                <Text style={ui.meta}>{option.text}</Text>
              </View>
              <Text style={styles.minutes}>{option.minutes} min / week</Text>
              <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={20} color={active ? colors.ember : colors.textMuted} />
            </Pressable>
          );
        })}

        <PrimaryButton title={saved ? 'Goal Saved' : 'Save Goal'} icon="checkmark-outline" onPress={() => void save()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 12 },
  hero: { gap: 6, marginTop: 2 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: colors.ember },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
  },
  optionActive: { borderColor: colors.ember, backgroundColor: 'rgba(255,138,31,0.10)' },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  minutes: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
});
