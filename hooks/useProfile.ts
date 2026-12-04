'use client';

import { useCallback, useEffect, useState } from 'react';
import type { UserProfile } from '@/types';

interface UseProfileReturn {
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

async function requestProfile(): Promise<UserProfile> {
  const res = await fetch('/api/profile');

  if (!res.ok) {
    throw new Error('Failed to fetch profile');
  }

  const data: UserProfile = await res.json();
  return data;
}

export function useProfile(): UseProfileReturn {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const data = await requestProfile();
        if (active) setProfile(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }, []);

  return { profile, loading, error, refetch };
}
