import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, type IconName } from '../components/brand';
import { PrimaryButton, Screen, styles as ui } from '../components/ui';
import { setAccountType, type AccountType } from '../lib/preferences';
import { colors } from '../lib/theme';

const OPTIONS: {
  key: AccountType;
  title: string;
  text: string;
  icon: IconName;
  colors: [string, string];
}[] = [
  {
    key: 'student',
    title: 'Student',
    text: 'Learn new skills, take courses, and achieve your goals.',
    icon: 'school-outline',
    colors: ['#7C3AED', '#2563EB'],
  },
  {
    key: 'instructor',
    title: 'Instructor',
    text: 'Create and share courses, and earn from your expertise.',
    icon: 'easel-outline',
    colors: ['#F59E0B', '#DB2777'],
  },
  {
    key: 'both',
    title: 'Both',
    text: 'Learn and teach. Get the best of both worlds.',
    icon: 'people-outline',
    colors: ['#A855F7', '#EC4899'],
  },
];

/** Select Account Type (mockup page 02 in the image order, page 08 in the page list). */
export default function AccountTypeScreen() {
  const router = useRouter();
  const [selected, setSelected] = useState<AccountType>('student');

  async function next(): Promise<void> {
    await setAccountType(selected);
    router.push(selected === 'instructor' ? '/register/instructor' : '/register');
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Logo size="sm" />
          <Pressable onPress={() => router.replace('/login')} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>

        <View style={styles.headingWrap}>
          <Text style={styles.title}>
            Select Your{'\n'}
            <Text style={styles.accent}>Account Type</Text>
          </Text>
          <Text style={ui.subheading}>Choose how you want to use ednori</Text>
        </View>

        <View style={styles.options}>
          {OPTIONS.map((option) => {
            const active = selected === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setSelected(option.key)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.option, active ? styles.optionActive : null]}
              >
                <LinearGradient colors={option.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.optionArt}>
                  <Ionicons name={option.icon} size={30} color="#FFFFFF" />
                </LinearGradient>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.optionTitle}>{option.title}</Text>
                  <Text style={ui.cardText}>{option.text}</Text>
                </View>
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={active ? colors.ember : colors.textMuted}
                />
              </Pressable>
            );
          })}
        </View>

        <PrimaryButton title="Continue" icon="arrow-forward" onPress={() => void next()} />
        <Text style={styles.footnote}>You can change this later in your profile settings.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, paddingBottom: 40, gap: 18 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  skip: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  headingWrap: { gap: 8, marginTop: 6 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', lineHeight: 38, letterSpacing: -0.8 },
  accent: { color: colors.ember },
  options: { gap: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
  },
  optionActive: { borderColor: colors.ember, backgroundColor: 'rgba(255,138,31,0.10)' },
  optionArt: { width: 62, height: 62, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  optionTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  footnote: { color: colors.textMuted, fontSize: 12.5, textAlign: 'center' },
});
