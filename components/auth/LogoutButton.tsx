'use client';

import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FormError } from '@/components/auth/FormError';
import { Button } from '@/components/shared/Button';
import { AuthRequestError } from '@/contexts/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import type { AuthErrorCode } from '@/types';

export function LogoutButton() {
  const t = useTranslations('auth');
  const router = useRouter();
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  const onClick = async () => {
    setBusy(true);
    setError(null);
    try {
      await signOut();
      router.replace('/login?loggedOut=1');
    } catch (err) {
      setError(err instanceof AuthRequestError ? err.code : 'UNKNOWN_ERROR');
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && <FormError code={error} />}
      <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={onClick}>
        {busy && <LoaderCircle aria-hidden size={16} className="animate-spin" />}
        {busy ? t('profile.loggingOut') : t('profile.logout')}
      </Button>
    </div>
  );
}
