import * as SecureStore from 'expo-secure-store';

/** Local device flags (not account data). Stored in expo-secure-store with the session. */
const ONBOARDED_KEY = 'ednori.onboarded';

export async function isOnboarded(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(ONBOARDED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setOnboarded(): Promise<void> {
  try {
    await SecureStore.setItemAsync(ONBOARDED_KEY, '1');
  } catch {
    // A failed flag write only means the welcome screens show again next launch.
  }
}
