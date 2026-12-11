'use client';

import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormError } from '@/components/auth/FormError';
import { Alert } from '@/components/shared/Alert';
import { Button } from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import { AuthRequestError, postAuth } from '@/contexts/AuthContext';
import { resetRequestSchema } from '@/lib/validation/auth';
import type { AuthErrorCode } from '@/types';

interface ResetRequestFormProps {
  linkInvalid?: boolean;
}

export function ResetRequestForm({ linkInvalid }: ResetRequestFormProps) {
  const t = useTranslations('auth');
  const [serverError, setServerError] = useState<AuthErrorCode | null>(null);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetRequestSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });

  const fieldError = (message?: string) => (message ? t(`errors.${message}`) : undefined);

  const onSubmit = handleSubmit(async ({ email }) => {
    setServerError(null);
    try {
      await postAuth('/api/auth/reset-password', { email });
      setSent(true);
    } catch (error) {
      setServerError(error instanceof AuthRequestError ? error.code : 'UNKNOWN_ERROR');
    }
  });

  if (sent) {
    return <Alert variant="success" title={t('resetRequest.sentTitle')}>{t('resetRequest.sentBody')}</Alert>;
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={isSubmitting} className="flex flex-col gap-4">
      {linkInvalid && !serverError && <FormError code="INVALID_RESET_TOKEN" />}
      {serverError && <FormError code={serverError} />}

      <Input
        {...register('email')}
        type="email"
        label={t('resetRequest.emailLabel')}
        autoComplete="email"
        required
        disabled={isSubmitting}
        errorMessage={fieldError(errors.email?.message)}
      />

      <Button type="submit" fullWidth disabled={isSubmitting}>
        {isSubmitting && <LoaderCircle aria-hidden size={16} className="animate-spin" />}
        {isSubmitting ? t('resetRequest.submitting') : t('resetRequest.submit')}
      </Button>
    </form>
  );
}
