import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../components/brand';
import { ErrorNote, Field, InfoNote, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { ApiError, updateAge, updateMe, updateRegion } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { colors, gradients, initials } from '../../lib/theme';

const REGIONS: { name: string; code: string; timezone: string }[] = [
  { name: 'Nigeria', code: 'NG', timezone: 'Africa/Lagos' },
  { name: 'Ghana', code: 'GH', timezone: 'Africa/Accra' },
  { name: 'Kenya', code: 'KE', timezone: 'Africa/Nairobi' },
  { name: 'South Africa', code: 'ZA', timezone: 'Africa/Johannesburg' },
  { name: 'United Kingdom', code: 'GB', timezone: 'Europe/London' },
  { name: 'United States', code: 'US', timezone: 'America/New_York' },
  { name: 'Canada', code: 'CA', timezone: 'America/Toronto' },
  { name: 'India', code: 'IN', timezone: 'Asia/Kolkata' },
];

/** Complete Your Profile (page 17). Saves name, bio, date of birth and region through real APIs. */
export default function CompleteProfileScreen() {
  const router = useRouter();
  const { me, refreshMe } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [region, setRegion] = useState(REGIONS[0]!);
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me) {
      setDisplayName((prev) => prev || me.actor.displayName || '');
      setBio((prev) => prev || me.actor.bio || '');
    }
  }, [me]);

  async function save(): Promise<void> {
    setError(null);
    setInfo(null);
    setBusy(true);
    const notes: string[] = [];
    try {
      if (displayName.trim()) await updateMe({ displayName: displayName.trim(), bio });
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
        await updateAge(dateOfBirth.trim());
      } else if (dateOfBirth.trim()) {
        throw new ApiError(422, 'validation_failed', 'Enter your date of birth as YYYY-MM-DD.');
      }
      await updateRegion(region.code, region.timezone);
      await refreshMe();
      if (stateName.trim() || city.trim()) notes.push('State and city are not saved by the server yet.');
      if (notes.length) setInfo(notes.join(' '));
      else router.push('/interests');
      if (notes.length) router.push('/interests');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot save your profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            <RoundButton icon="arrow-back" label="Go back" onPress={() => router.back()} />
            <Logo size="sm" />
            <Text style={styles.skip} onPress={() => router.push('/interests')}>
              Skip
            </Text>
          </View>

          <View style={styles.hero}>
            <Text style={styles.title}>
              Complete Your{'\n'}
              <Text style={styles.accent}>Profile</Text>
            </Text>
            <Text style={ui.subheading}>Help us know you better for a personalized learning experience.</Text>
          </View>

          <ErrorNote message={error} />
          {info ? <InfoNote text={info} tone="warn" /> : null}

          <View style={ui.card}>
            <Text style={ui.cardTitle}>Profile Photo</Text>
            <View style={styles.photoRow}>
              <LinearGradient colors={gradients.purple} style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(displayName || me?.actor.email || 'Learner')}</Text>
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={ui.meta}>Upload JPG, PNG · not available in the app yet</Text>
              </View>
              <Ionicons name="camera-outline" size={21} color={colors.textMuted} />
            </View>
          </View>

          <Field label="Full Name" icon="person-outline" value={displayName} onChangeText={setDisplayName} placeholder="Your full name" />
          <Field
            label="Date of Birth"
            icon="calendar-outline"
            value={dateOfBirth}
            onChangeText={setDateOfBirth}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
          />

          <View style={styles.field}>
            <Text style={styles.label}>Country</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {REGIONS.map((item) => {
                const active = item.code === region.code;
                return (
                  <Pressable
                    key={item.code}
                    onPress={() => setRegion(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.chip, active ? styles.chipActive : null]}
                  >
                    <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{item.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.twoCols}>
            <View style={{ flex: 1 }}>
              <Field label="State" value={stateName} onChangeText={setStateName} placeholder="State" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="City" value={city} onChangeText={setCity} placeholder="City" />
            </View>
          </View>
          <Field label="About Me" value={bio} onChangeText={setBio} multiline maxLength={500} placeholder="Tell us about yourself…" />

          <PrimaryButton title="Complete Profile" icon="arrow-forward" onPress={() => void save()} loading={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 22, paddingBottom: 44, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  skip: { color: colors.textSecondary, fontSize: 14, fontWeight: '700', minWidth: 42, textAlign: 'right' },
  hero: { gap: 6 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', lineHeight: 36, letterSpacing: -0.7 },
  accent: { color: colors.ember },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  field: { gap: 7 },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  chipActive: { backgroundColor: 'rgba(124,58,237,0.3)', borderColor: colors.violet },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.text },
  twoCols: { flexDirection: 'row', gap: 10 },
});
