import { useTranslations } from 'next-intl';
import { Alert } from '@/components/shared/Alert';
import type { AuthErrorCode } from '@/types';

interface FormErrorProps {
  code: AuthErrorCode;
  className?: string;
}

export function FormError({ code, className }: FormErrorProps) {
  const t = useTranslations('auth.errors');

  return (
    <Alert variant="error" className={className}>
      {t(code)}
    </Alert>
  );
}
