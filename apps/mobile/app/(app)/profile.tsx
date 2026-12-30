import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, updateMe } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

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

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={ui.heading}>Profile</Text>
            <Text style={ui.subheading}>Your account details on ednori.</Text>
          </View>

          <View style={ui.card}>
            <Text style={ui.meta}>Email</Text>
            <Text style={ui.cardTitle}>{me?.actor.email ?? session?.actor.email ?? ''}</Text>
            {me?.actor.roles?.length ? (
              <Text style={ui.meta}>Roles: {me.actor.roles.join(', ')}</Text>
            ) : null}
          </View>

          <ErrorNote message={error} />
          {saved ? (
            <View style={styles.savedNote}>
              <Text style={styles.savedText}>Profile saved.</Text>
            </View>
          ) : null}

          <Field
            label="Display name"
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
          <PrimaryButton title="Save profile" onPress={save} loading={busy} />

          <PrimaryButton title="Sign out" variant="secondary" onPress={() => void handleSignOut()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { gap: 6, marginTop: 8 },
  savedNote: {
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderColor: 'rgba(52,211,153,0.4)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  savedText: { color: colors.success, fontSize: 13, fontWeight: '600' },
});
