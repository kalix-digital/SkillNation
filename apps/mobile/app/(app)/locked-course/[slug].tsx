import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

/** Locked Course Content (page 50). */
export default function LockedCourseScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <View style={styles.hero}>
          <View style={styles.circle}>
            <Ionicons name="lock-closed" size={34} color={colors.ember} />
          </View>
          <Text style={ui.heading}>Content Locked</Text>
          <Text style={ui.subheading}>This lesson is not available yet. Enrol in the course or complete the required steps to unlock it.</Text>
        </View>
        <InfoNote text="Some courses are free, some are paid, and some unlock through referrals. The course page shows the right option for this course." />
        <PrimaryButton title="View Course" icon="arrow-forward" onPress={() => (slug ? router.push(`/course/${slug}`) : router.back())} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  circle: { width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,138,31,0.12)', alignItems: 'center', justifyContent: 'center' },
});
