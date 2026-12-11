'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormError } from '@/components/auth/FormError';
import { PasswordField } from '@/components/auth/PasswordField';
import { Alert } from '@/components/shared/Alert';
import { Button } from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import { AuthRequestError } from '@/contexts/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import { getSafeNext } from '@/lib/auth/safe-redirect';
import { loginRequestSchema } from '@/lib/validation/auth';
import type { AuthErrorCode } from '@/types';

interface LoginFormProps {
  next?: string;
  notice?: 'expired' | 'resetSuccess' | 'loggedOut';
}

export function LoginForm({ next, notice }: LoginFormProps) {
  const t = useTranslations('auth');
  const router = useRouter();
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<AuthErrorCode | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginRequestSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const busy = isSubmitting || succeeded;
  const fieldError = (message?: string) => (message ? t(`errors.${message}`) : undefined);

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setServerError(null);
    try {
      await signIn(email, password);
      setSucceeded(true);
      router.replace(getSafeNext(next));
    } catch (error) {
      const code = error instanceof AuthRequestError ? error.code : 'UNKNOWN_ERROR';
      setServerError(code);
      if (code !== 'NETWORK_ERROR') setValue('password', '');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={busy} className="flex flex-col gap-4">
      {notice === 'expired' && <Alert variant="warning">{t('errors.SESSION_EXPIRED')}</Alert>}
      {notice === 'resetSuccess' && <Alert variant="success">{t('login.resetSuccess')}</Alert>}
      {notice === 'loggedOut' && <Alert variant="info">{t('login.loggedOut')}</Alert>}
      {serverError && <FormError code={serverError} />}
      {succeeded && <Alert variant="success">{t('login.success')}</Alert>}

      <Input
        {...register('email')}
        type="email"
        label={t('login.emailLabel')}
        autoComplete="email"
        required
        disabled={busy}
        errorMessage={fieldError(errors.email?.message)}
      />

      <div className="flex flex-col gap-2">
        <PasswordField
          {...register('password')}
          label={t('login.passwordLabel')}
          autoComplete="current-password"
          required
          disabled={busy}
          errorMessage={fieldError(errors.password?.message)}
        />
        <Link href="/reset-password" className="self-end text-sm text-primary hover:underline">
          {t('login.forgotPassword')}
        </Link>
      </div>

      <Button type="submit" fullWidth disabled={busy}>
        {busy && <LoaderCircle aria-hidden size={16} className="animate-spin" />}
        {busy ? t('login.submitting') : t('login.submit')}
      </Button>
    </form>
  );
}
