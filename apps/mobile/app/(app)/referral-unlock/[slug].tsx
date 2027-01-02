import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse, getReferralSummary, listUnlocks } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { ReferralSummary, UnlockProgress } from '../../../lib/types';

/** Referral Course Unlock (page 51). */
export default function ReferralUnlockScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [progress, setProgress] = useState<UnlockProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, unlocks, course] = await Promise.all([getReferralSummary(), listUnlocks(), slug ? getCourse(slug) : Promise.resolve(null)]);
      setSummary(s);
      const match = unlocks.find((item) => item.courseSlug === slug || (course && item.courseId === course.id)) ?? null;
      setProgress(match);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load referral progress.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function shareLink() {
    if (!summary?.link) return;
    await Share.share({ message: `Join ednori with my link: ${summary.link}` });
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Referral Unlock</Text>
        <Text style={ui.subheading}>Invite friends to unlock this course.</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : (
          <>
            {progress ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>{progress.courseTitle}</Text>
                <Text style={styles.big}>
                  {progress.qualifiedCount} / {progress.threshold}
                </Text>
                <Text style={ui.cardText}>
                  {progress.unlocked ? 'Unlocked. You can start learning now.' : `${progress.remaining} more qualified referral${progress.remaining === 1 ? '' : 's'} needed.`}
                </Text>
              </View>
            ) : (
              <View style={ui.card}>
                <Text style={ui.cardText}>This course does not have referral unlock progress for your account.</Text>
              </View>
            )}
            {summary ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Your referral code</Text>
                <Text style={styles.code}>{summary.code}</Text>
                <Text style={ui.meta}>{summary.link}</Text>
              </View>
            ) : null}
            <PrimaryButton title="Share Invite Link" icon="share-social-outline" onPress={shareLink} />
            {slug ? <PrimaryButton title="Back to Course" variant="secondary" onPress={() => router.push(`/course/${slug}`)} /> : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.ember, fontSize: 30, fontWeight: '800' },
  code: { color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: 1 },
});
