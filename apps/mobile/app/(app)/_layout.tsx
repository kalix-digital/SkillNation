import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../../lib/auth';
import { colors } from '../../lib/theme';

export default function AppLayout() {
  const { loading, session } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.ember} size="large" />
      </View>
    );
  }

  if (!session) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.emberFrom,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.raised, borderTopColor: colors.line },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Home' }} />
      <Tabs.Screen name="courses/index" options={{ title: 'Courses' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="course/[slug]" options={{ href: null }} />
      <Tabs.Screen name="learn/[courseId]/[lessonId]" options={{ href: null }} />
      <Tabs.Screen name="review/[courseId]" options={{ href: null }} />
      <Tabs.Screen name="quiz/[courseId]/index" options={{ href: null }} />
      <Tabs.Screen name="quiz/[courseId]/attempt/[attemptId]" options={{ href: null }} />
      <Tabs.Screen name="quiz-link/[token]/index" options={{ href: null }} />
      <Tabs.Screen name="quiz-link/[token]/attempt/[attemptId]" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
