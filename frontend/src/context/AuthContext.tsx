import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api';
import type { AuthUser } from '../api/types';
import type { Profile } from '../types/db';

interface AuthCtx {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (u: AuthUser | null) => {
    if (!u) { setProfile(null); return; }
    let p = await api.getMyProfile().catch(() => null);
    if (!p) { // profile row is created by a DB trigger right after signup; retry once
      await new Promise((r) => setTimeout(r, 800));
      p = await api.getMyProfile().catch(() => null);
    }
    setProfile(p);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const u = await api.getUser();
      if (!alive) return;
      setUser(u);
      await loadProfile(u);
      if (alive) setLoading(false);
    })();
    const unsub = api.onAuthChange(async (u) => {
      setUser((prev) => (prev?.id === u?.id ? prev : u));
      setLoading(true);
      await loadProfile(u);
      setLoading(false);
    });
    return () => { alive = false; unsub(); };
  }, [loadProfile]);

  const value = useMemo<AuthCtx>(() => ({
    user, profile, loading,
    refreshProfile: () => loadProfile(user),
    signOut: async () => { await api.signOut(); setUser(null); setProfile(null); },
  }), [user, profile, loading, loadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

export function homeForRole(role: Profile['role'] | undefined) {
  return role === 'admin' ? '/admin' : role === 'delivery' ? '/delivery' : '/';
}
