import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

/** Course Completion Celebration (page 62). */
export default function CourseCompleteScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <PageHeader />
        <View style={styles.hero}>
          <View style={styles.circle}>
            <Ionicons name="trophy" size={42} color="#FFFFFF" />
          </View>
          <Text style={ui.heading}>Course Complete!</Text>
          <Text style={ui.subheading}>Congratulations on finishing this course.</Text>
        </View>
        <PrimaryButton title="View Progress" onPress={() => (courseId ? router.push(`/course-progress/${courseId}`) : router.back())} />
        <PrimaryButton title="Back to Dashboard" variant="secondary" onPress={() => router.replace('/dashboard')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  circle: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.ember, alignItems: 'center', justifyContent: 'center' },
});
