import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ApiError,
  clearSession,
  getMe,
  loadSession,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  saveSession,
  type StoredSession,
} from './api';
import type { MeData } from './types';

type AuthState = {
  loading: boolean;
  session: StoredSession | null;
  me: MeData | null;
  signIn: (email: string, password: string) => Promise<{ redirectTo: string | null }>;
  signUp: (displayName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<MeData | null>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [me, setMe] = useState<MeData | null>(null);

  const refreshMe = useCallback(async (): Promise<MeData | null> => {
    try {
      const data = await getMe();
      setMe(data);
      const current = await loadSession();
      if (current) {
        const next = { ...current, actor: { id: data.actor.id, email: data.actor.email } };
        await saveSession(next);
        setSession(next);
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthenticated') {
        await clearSession();
        setSession(null);
        setMe(null);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await loadSession();
      if (!active) return;
      if (stored) {
        setSession(stored);
        await refreshMe();
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshMe]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    const stored = await loadSession();
    setSession(stored);
    await refreshMe();
    return { redirectTo: result.redirectTo };
  }, [refreshMe]);

  const signUp = useCallback(async (displayName: string, email: string, password: string) => {
    await apiRegister(displayName, email, password);
  }, []);

  const signOut = useCallback(async () => {
    await apiLogout();
    setSession(null);
    setMe(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ loading, session, me, signIn, signUp, signOut, refreshMe }),
    [loading, session, me, signIn, signUp, signOut, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
