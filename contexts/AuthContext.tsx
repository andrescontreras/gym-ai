'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { authErrorCodes } from '@/lib/validation/auth';
import type { AuthErrorCode, AuthSuccessResponse, AuthUser, UserProfile } from '@/types';

type ProfileResponse = UserProfile & { emailVerified: boolean };

interface AuthContextType {
  user: AuthUser | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthSuccessResponse>;
  signUp: (email: string, password: string, name?: string) => Promise<AuthSuccessResponse>;
  signOut: () => Promise<void>;
}

export class AuthRequestError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode) {
    super(code);
    this.name = 'AuthRequestError';
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toAuthErrorCode(data: unknown): AuthErrorCode {
  const code = isRecord(data) ? data.code : undefined;
  return authErrorCodes.find((known) => known === code) ?? 'UNKNOWN_ERROR';
}

function isAuthSuccess(data: unknown): data is AuthSuccessResponse {
  return isRecord(data) && data.success === true && isRecord(data.user);
}

export async function postAuth(path: string, body?: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError('NETWORK_ERROR');
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new AuthRequestError(toAuthErrorCode(data));
  return data;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef<AuthUser | null>(null);

  const applySession = useCallback((nextUser: AuthUser | null, nextProfile: UserProfile | null) => {
    userRef.current = nextUser;
    setUser(nextUser);
    setProfile(nextProfile);
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const response = await fetch('/api/profile');
      if (!response.ok) {
        applySession(null, null);
        return;
      }
      const { emailVerified, ...profileData }: ProfileResponse = await response.json();
      applySession(
        {
          id: profileData.id,
          email: profileData.email,
          name: profileData.name,
          createdAt: profileData.createdAt,
          emailVerified,
        },
        profileData
      );
    } catch {
      applySession(null, null);
    }
  }, [applySession]);

  useEffect(() => {
    let active = true;

    async function loadInitialSession() {
      const { data, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error || !data.user) {
        applySession(null, null);
      } else {
        await loadProfile();
      }
      if (active) setLoading(false);
    }
    void loadInitialSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT' || userRef.current === null) return;
      applySession(null, null);
      router.replace('/login');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, router, applySession, loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const data = await postAuth('/api/auth/login', { email, password });
      if (!isAuthSuccess(data)) throw new AuthRequestError('UNKNOWN_ERROR');
      await loadProfile();
      router.refresh();
      return data;
    },
    [loadProfile, router]
  );

  const signUp = useCallback(
    async (email: string, password: string, name?: string) => {
      const data = await postAuth('/api/auth/signup', { email, password, name });
      if (!isAuthSuccess(data)) throw new AuthRequestError('UNKNOWN_ERROR');
      await loadProfile();
      router.refresh();
      return data;
    },
    [loadProfile, router]
  );

  const signOut = useCallback(async () => {
    await postAuth('/api/auth/logout');
    applySession(null, null);
    await supabase.auth.signOut({ scope: 'local' });
    router.refresh();
  }, [applySession, supabase, router]);

  const value = useMemo(
    () => ({ user, profile, loading, signIn, signUp, signOut }),
    [user, profile, loading, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within AuthProvider');
  }
  return context;
}
