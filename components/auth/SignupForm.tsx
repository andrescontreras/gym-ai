'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormError } from '@/components/auth/FormError';
import { PasswordField } from '@/components/auth/PasswordField';
import { PasswordStrengthIndicator } from '@/components/auth/PasswordStrengthIndicator';
import { Alert } from '@/components/shared/Alert';
import { Button } from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import { AuthRequestError } from '@/contexts/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import { signupFormSchema } from '@/lib/validation/auth';
import type { AuthErrorCode } from '@/types';

export function SignupForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const { signUp } = useAuth();
  const [serverError, setServerError] = useState<AuthErrorCode | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    trigger,
    formState: { errors, isSubmitting, isValid, dirtyFields },
  } = useForm({
    resolver: zodResolver(signupFormSchema),
    mode: 'onChange',
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  const password = useWatch({ control, name: 'password' });
  const confirmEdited = Boolean(dirtyFields.confirmPassword);
  const busy = isSubmitting || succeeded;
  const fieldError = (message?: string) => (message ? t(`errors.${message}`) : undefined);

  useEffect(() => {
    if (confirmEdited) void trigger('confirmPassword');
  }, [password, confirmEdited, trigger]);

  const onSubmit = handleSubmit(async ({ email, password: newPassword, name }) => {
    setServerError(null);
    try {
      await signUp(email, newPassword, name);
      setSucceeded(true);
      router.replace('/onboarding');
    } catch (error) {
      setServerError(error instanceof AuthRequestError ? error.code : 'UNKNOWN_ERROR');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={busy} className="flex flex-col gap-4">
      {serverError && (
        <div className="flex flex-col gap-2">
          <FormError code={serverError} />
          {serverError === 'EMAIL_EXISTS' && (
            <Link href="/login" className="self-start text-sm font-medium text-primary hover:underline">
              {t('signup.loginInstead')}
            </Link>
          )}
        </div>
      )}
      {succeeded && <Alert variant="success">{t('signup.success')}</Alert>}

      <Input
        {...register('email')}
        type="email"
        label={t('signup.emailLabel')}
        autoComplete="email"
        required
        disabled={busy}
        errorMessage={fieldError(errors.email?.message)}
      />

      <div className="flex flex-col gap-3">
        <PasswordField
          {...register('password')}
          label={t('signup.passwordLabel')}
          autoComplete="new-password"
          required
          disabled={busy}
          helperText={t('signup.passwordHelper')}
          errorMessage={fieldError(errors.password?.message)}
        />
        <PasswordStrengthIndicator password={password} />
      </div>

      <PasswordField
        {...register('confirmPassword')}
        label={t('signup.confirmPasswordLabel')}
        autoComplete="new-password"
        required
        disabled={busy}
        errorMessage={fieldError(errors.confirmPassword?.message)}
      />

      <Input
        {...register('name', { setValueAs: (value: string) => (value.trim() === '' ? undefined : value) })}
        label={t('signup.nameLabel')}
        autoComplete="name"
        disabled={busy}
        errorMessage={fieldError(errors.name?.message)}
      />

      <Button type="submit" fullWidth disabled={!isValid || busy}>
        {busy && <LoaderCircle aria-hidden size={16} className="animate-spin" />}
        {busy ? t('signup.submitting') : t('signup.submit')}
      </Button>
    </form>
  );
}
