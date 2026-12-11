import { useTranslations } from 'next-intl';
import { getPasswordStrength } from '@/lib/auth/password-strength';
import { cn } from '@/lib/utils/cn';

interface PasswordStrengthIndicatorProps {
  password: string;
  className?: string;
}

const BAR_COUNT = 4;

function getBarColor(strength: number) {
  if (strength <= 1) return 'bg-error';
  if (strength === 2) return 'bg-yellow-500';
  return 'bg-green-500';
}

export function PasswordStrengthIndicator({ password, className }: PasswordStrengthIndicatorProps) {
  const t = useTranslations('auth');

  if (!password) return null;

  const strength = getPasswordStrength(password);
  const filledBars = Math.max(strength, 1);

  return (
    <div className={cn('flex flex-col gap-1.5', className)} aria-live="polite">
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: BAR_COUNT }, (_, index) => (
          <div
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors duration-normal',
              index < filledBars ? getBarColor(strength) : 'bg-surface-variant'
            )}
          />
        ))}
      </div>
      <p className="text-sm text-on-surface-variant">
        {t('password.strengthLabel', { level: t(`strength.${strength}`) })}
      </p>
    </div>
  );
}
