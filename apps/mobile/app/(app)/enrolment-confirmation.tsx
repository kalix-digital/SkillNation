import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageHeader, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

/** Enrollment Confirmation (page 49). */
export default function EnrolmentConfirmationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slug?: string; title?: string }>();
  const title = params.title || 'your course';

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <View style={styles.hero}>
          <View style={styles.circle}>
            <Ionicons name="checkmark" size={40} color="#FFFFFF" />
          </View>
          <Text style={ui.heading}>Enrolled!</Text>
          <Text style={ui.subheading}>You are now enrolled in {title}.</Text>
        </View>
        <PrimaryButton title="Start Learning" icon="play" onPress={() => (params.slug ? router.replace(`/course/${params.slug}`) : router.replace('/dashboard'))} />
        <PrimaryButton title="Go to My Courses" variant="secondary" onPress={() => router.replace('/my-courses')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  circle: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
});
