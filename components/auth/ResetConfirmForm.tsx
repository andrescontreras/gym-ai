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
import { AuthRequestError, postAuth } from '@/contexts/AuthContext';
import { resetConfirmFormSchema } from '@/lib/validation/auth';
import type { AuthErrorCode } from '@/types';

export function ResetConfirmForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const [serverError, setServerError] = useState<AuthErrorCode | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    trigger,
    formState: { errors, isSubmitting, isValid, dirtyFields },
  } = useForm({
    resolver: zodResolver(resetConfirmFormSchema),
    mode: 'onChange',
    defaultValues: { password: '', confirmPassword: '' },
  });

  const password = useWatch({ control, name: 'password' });
  const confirmEdited = Boolean(dirtyFields.confirmPassword);
  const busy = isSubmitting || succeeded;
  const fieldError = (message?: string) => (message ? t(`errors.${message}`) : undefined);

  useEffect(() => {
    if (confirmEdited) void trigger('confirmPassword');
  }, [password, confirmEdited, trigger]);

  const onSubmit = handleSubmit(async ({ password: newPassword }) => {
    setServerError(null);
    try {
      await postAuth('/api/auth/reset-password/confirm', { password: newPassword });
      setSucceeded(true);
      router.replace('/login?reset=success');
    } catch (error) {
      setServerError(error instanceof AuthRequestError ? error.code : 'UNKNOWN_ERROR');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={busy} className="flex flex-col gap-4">
      {serverError && (
        <div className="flex flex-col gap-2">
          <FormError code={serverError} />
          {serverError === 'INVALID_RESET_TOKEN' && (
            <Link href="/reset-password" className="self-start text-sm font-medium text-primary hover:underline">
              {t('resetConfirm.requestNewLink')}
            </Link>
          )}
        </div>
      )}
      {succeeded && <Alert variant="success">{t('resetConfirm.success')}</Alert>}

      <div className="flex flex-col gap-3">
        <PasswordField
          {...register('password')}
          label={t('resetConfirm.passwordLabel')}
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
        label={t('resetConfirm.confirmPasswordLabel')}
        autoComplete="new-password"
        required
        disabled={busy}
        errorMessage={fieldError(errors.confirmPassword?.message)}
      />

      <Button type="submit" fullWidth disabled={!isValid || busy}>
        {busy && <LoaderCircle aria-hidden size={16} className="animate-spin" />}
        {busy ? t('resetConfirm.submitting') : t('resetConfirm.submit')}
      </Button>
    </form>
  );
}
