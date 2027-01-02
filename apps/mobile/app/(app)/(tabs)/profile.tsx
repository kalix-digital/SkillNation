import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, updateMe } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { colors, gradients, initials } from '../../../lib/theme';

/** Profile and account settings (mockup page 110). */
export default function ProfileScreen() {
  const router = useRouter();
  const { me, session, refreshMe, signOut } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me) {
      setDisplayName(me.actor.displayName ?? '');
      setBio(me.actor.bio ?? '');
    }
  }, [me]);

  async function save() {
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      await updateMe({ displayName: displayName.trim(), bio });
      await refreshMe();
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot save your profile.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace('/login');
  }

  const name = me?.actor.displayName || session?.actor.email || 'Learner';
  const email = me?.actor.email ?? session?.actor.email ?? '';

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <LinearGradient colors={gradients.purple} style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(name)}</Text>
            </LinearGradient>
            <Text style={ui.heading}>{name}</Text>
            <Text style={ui.subheading}>{email}</Text>
            {me?.actor.roles?.length ? (
              <View style={styles.rolePill}>
                <Ionicons name="shield-checkmark-outline" size={13} color={colors.violet} />
                <Text style={styles.roleText}>{me.actor.roles.join(', ')}</Text>
              </View>
            ) : null}
          </View>

          <View style={ui.card}>
            <Text style={ui.cardTitle}>Account</Text>
            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={17} color={colors.textMuted} />
              <Text style={ui.cardText}>{email}</Text>
            </View>
          </View>

          <ErrorNote message={error} />
          {saved ? (
            <View style={styles.savedNote}>
              <Ionicons name="checkmark-circle" size={17} color={colors.success} />
              <Text style={styles.savedText}>Profile saved.</Text>
            </View>
          ) : null}

          <Text style={ui.sectionTitle}>Edit Profile</Text>
          <Field
            label="Display name"
            icon="person-outline"
            value={displayName}
            onChangeText={setDisplayName}
            autoComplete="name"
            placeholder="Your name"
          />
          <Field
            label="Bio"
            value={bio}
            onChangeText={setBio}
            multiline
            placeholder="Tell other learners about yourself"
          />
          <PrimaryButton title="Save Profile" icon="checkmark-outline" onPress={save} loading={busy} />

          <View style={styles.spacer} />
          <PrimaryButton title="Sign Out" icon="log-out-outline" variant="secondary" onPress={() => void handleSignOut()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { alignItems: 'center', gap: 6, marginTop: 8 },
  avatar: { width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  avatarText: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(167,139,250,0.12)',
    borderColor: 'rgba(167,139,250,0.3)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleText: { color: colors.violet, fontSize: 11.5, fontWeight: '700' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderColor: 'rgba(52,211,153,0.4)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  savedText: { color: colors.success, fontSize: 13, fontWeight: '700' },
  spacer: { height: 6 },
});
