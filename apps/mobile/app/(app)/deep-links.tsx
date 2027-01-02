import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../components/ui';
import { colors } from '../../lib/theme';

/** Deep links (§9 native extras). The app scheme is `ednori://`. */
export default function DeepLinksScreen() {
  const router = useRouter();
  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Deep Links</Text>
        <Text style={ui.subheading}>Open ednori screens from a link.</Text>
        <InfoNote text="Supported links: ednori://courses, ednori://quiz/{courseId}, and https://ednori.com/courses or /quiz paths." />
        <PrimaryButton title="Open Courses" onPress={() => router.push('/courses')} />
        <PrimaryButton title="Test ednori:// scheme" variant="secondary" onPress={() => Linking.openURL('ednori://courses').catch(() => undefined)} />
      </ScrollView>
    </Screen>
  );
}
