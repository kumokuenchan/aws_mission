import React, { createContext, useContext, useEffect, useState } from 'react';
import { Amplify } from 'aws-amplify';
import { getCurrentUser, signOut, fetchAuthSession } from 'aws-amplify/auth';
import type { AuthUser } from 'aws-amplify/auth';
import { Hub } from 'aws-amplify/utils';

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: import.meta.env.VITE_USER_POOL_ID,
      userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID,
    },
  },
});

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({ user: null, accessToken: null, loading: true, signOut: async () => {} });
export const useAuthContext = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const doRefresh = async () => {
      try {
        const cu = await getCurrentUser();
        const session = await fetchAuthSession();
        const token = session.tokens?.idToken?.toString() ?? session.tokens?.accessToken?.toString() ?? null;
        if (!cancelled) { setUser(cu); setAccessToken(token); }
      } catch {
        if (!cancelled) { setUser(null); setAccessToken(null); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    doRefresh();

    const unsub = Hub.listen('auth', ({ payload }: any) => {
      if (payload.event === 'signedIn') doRefresh();
      if (payload.event === 'signedOut') {
        if (!cancelled) { setUser(null); setAccessToken(null); setLoading(false); }
      }
    });

    return () => { cancelled = true; unsub(); };
  }, []);

  return (
    <AuthContext.Provider value={{ user, accessToken, loading, signOut: () => signOut() }}>
      {children}
    </AuthContext.Provider>
  );
}
