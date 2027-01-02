import { Ionicons } from '@expo/vector-icons';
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
        tabBarActiveTintColor: colors.violet,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: '#0D0720',
          borderTopColor: colors.lineSoft,
          borderTopWidth: 1,
          height: 68,
          paddingTop: 8,
          paddingBottom: 10,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, color }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={typeof color === 'string' ? color : colors.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="courses/index"
        options={{
          title: 'My Courses',
          tabBarIcon: ({ focused, color }) => (
            <Ionicons name={focused ? 'play-circle' : 'play-circle-outline'} size={24} color={typeof color === 'string' ? color : colors.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, color }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={typeof color === 'string' ? color : colors.textMuted} />
          ),
        }}
      />
      <Tabs.Screen name="course/[slug]" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="learn/[courseId]/[lessonId]" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="review/[courseId]" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="quiz/[courseId]/index" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="quiz/[courseId]/attempt/[attemptId]" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="quiz-link/[token]/index" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="quiz-link/[token]/attempt/[attemptId]" options={{ href: null, tabBarStyle: { display: 'none' } }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
