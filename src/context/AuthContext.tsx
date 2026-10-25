import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';
import { validateNewPassword } from '@/lib/password-change';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  onlineIds: Set<string>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  changeInitialPassword: (password: string, confirmation: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const currentPassword = useRef<string | undefined>();

  useEffect(() => {
    let active = true;
    let version = 0;
    const applySession = async (nextSession: Session | null) => {
      const request = ++version;
      if (!active) return;
      setLoading(true);
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      const { data } = nextSession?.user
        ? await supabase.rpc('has_role', { _user_id: nextSession.user.id, _role: 'admin' })
        : { data: false };
      if (active && request === version) {
        setIsAdmin(Boolean(data));
        setLoading(false);
      }
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Run auth-dependent requests after the auth callback releases its lock.
      setTimeout(() => { if (active) void applySession(nextSession); }, 0);
    });
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (version === 0) void applySession(initialSession);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  // Broadcast + observe presence so supervisors can see who is online
  useEffect(() => {
    if (!user) {
      setOnlineIds(new Set());
      return;
    }
    const channel = supabase.channel('online-supervisors', {
      config: { presence: { key: user.id } },
    });
    const sync = () => setOnlineIds(new Set(Object.keys(channel.presenceState())));
    channel
      .on('presence', { event: 'sync' }, sync)
      .on('presence', { event: 'join' }, sync)
      .on('presence', { event: 'leave' }, sync)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: user.id, email: user.email, online_at: new Date().toISOString() });
        }
      });
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) currentPassword.current = password;
    return { error: error?.message ?? null };
  };

  const changeInitialPassword = async (password: string, confirmation: string) => {
    const validationError = validateNewPassword(password, confirmation, currentPassword.current);
    if (validationError) return { error: validationError };
    const { data, error } = await supabase.auth.updateUser({
      password,
      ...(currentPassword.current ? { current_password: currentPassword.current } : {}),
      data: { must_change_password: false },
    });
    if (error) return { error: error.message };
    if (!data.user) return { error: 'Please sign in again and retry.' };
    currentPassword.current = undefined;
    setUser(data.user);
    return { error: null };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    currentPassword.current = undefined;
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, isAdmin, onlineIds, signIn, signUp, signOut, changeInitialPassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
