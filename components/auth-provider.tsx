'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase, getMembership, homePathForRole, type Membership, type UserRole } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

interface AuthState {
  loading: boolean;
  user: User | null;
  membership: Membership | null;
  role: UserRole | null;
}

interface AuthContextValue extends AuthState {
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  loading: true,
  user: null,
  membership: null,
  role: null,
  signOut: async () => {},
  refresh: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ loading: true, user: null, membership: null, role: null });

  const load = async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user ?? null;
    if (!user) {
      setState({ loading: false, user: null, membership: null, role: null });
      return;
    }
    const membership = await getMembership();
    setState({
      loading: false,
      user,
      membership,
      role: membership?.role ?? null,
    });
  };

  useEffect(() => {
    load();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        if (!session) {
          setState({ loading: false, user: null, membership: null, role: null });
        }
      })();
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setState({ loading: false, user: null, membership: null, role: null });
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{ ...state, signOut, refresh: load }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export { homePathForRole };
