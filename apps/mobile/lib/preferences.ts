import * as SecureStore from 'expo-secure-store';

/** Local device flags (not account data). Stored in expo-secure-store with the session. */
const ONBOARDED_KEY = 'ednori.onboarded';
const ACCOUNT_TYPE_KEY = 'ednori.accountType';
const INTERESTS_KEY = 'ednori.interests';

export type AccountType = 'student' | 'instructor' | 'both';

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

/** The account type chosen on page 08. Local only: the server assigns roles. */
export async function setAccountType(value: AccountType): Promise<void> {
  try {
    await SecureStore.setItemAsync(ACCOUNT_TYPE_KEY, value);
  } catch {
    // Not critical: the register screen still works.
  }
}

export async function getAccountType(): Promise<AccountType | null> {
  try {
    const value = await SecureStore.getItemAsync(ACCOUNT_TYPE_KEY);
    return value === 'student' || value === 'instructor' || value === 'both' ? value : null;
  } catch {
    return null;
  }
}

/** Chosen learning interests (page 18). Local only until the profile API stores them. */
export async function setInterests(slugs: string[]): Promise<void> {
  try {
    await SecureStore.setItemAsync(INTERESTS_KEY, JSON.stringify(slugs));
  } catch {
    // Not critical.
  }
}

export async function getInterests(): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(INTERESTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}
