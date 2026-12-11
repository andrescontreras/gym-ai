'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { FormError } from '@/components/auth/FormError';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { Alert } from '@/components/shared/Alert';
import { cn } from '@/lib/utils/cn';
import type { AuthErrorCode, UserProfile } from '@/types';

type Units = UserProfile['units'];
type Locale = 'en' | 'es';

interface ProfileViewProps {
  email: string;
  name: string | null;
  joinedAt: string;
  units: Units | null;
}

interface ChoiceGroupProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string }[];
  disabled?: boolean;
  onChange: (value: T) => void;
}

function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  options,
  disabled,
  onChange,
}: ChoiceGroupProps<T>) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-on-surface">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex min-h-12 cursor-pointer items-center justify-center rounded-md border px-3 text-sm font-medium',
              'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50',
              option.value === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-foreground hover:bg-accent'
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

async function patchUnits(units: Units): Promise<AuthErrorCode | null> {
  try {
    const response = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ units }),
    });
    if (response.ok) return null;
    return response.status === 401 ? 'SESSION_EXPIRED' : 'SERVER_ERROR';
  } catch {
    return 'NETWORK_ERROR';
  }
}

export function ProfileView({ email, name, joinedAt, units: initialUnits }: ProfileViewProps) {
  const t = useTranslations('auth.profile');
  const router = useRouter();
  const locale = useLocale() === 'es' ? 'es' : 'en';
  const [units, setUnits] = useState(initialUnits);
  const [savingUnits, setSavingUnits] = useState(false);
  const [unitsSaved, setUnitsSaved] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  const changeUnits = async (next: Units) => {
    const previous = units;
    setUnits(next);
    setSavingUnits(true);
    setUnitsSaved(false);
    setError(null);
    const code = await patchUnits(next);
    setSavingUnits(false);
    if (code) {
      setUnits(previous);
      setError(code);
      return;
    }
    setUnitsSaved(true);
    router.refresh();
  };

  const changeLocale = (next: Locale) => {
    document.cookie = `locale=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <dl className="flex flex-col gap-4">
        {[
          { label: t('emailLabel'), value: email },
          { label: t('nameLabel'), value: name ?? t('noName') },
          { label: t('joinedLabel'), value: joinedAt },
        ].map((item) => (
          <div key={item.label} className="flex flex-col gap-0.5">
            <dt className="text-sm text-on-surface-variant">{item.label}</dt>
            <dd className="break-words text-base text-on-surface">{item.value}</dd>
          </div>
        ))}
      </dl>

      {error && <FormError code={error} />}
      {unitsSaved && <Alert variant="success">{t('unitsSaved')}</Alert>}

      {units && (
        <ChoiceGroup
          legend={t('unitsLabel')}
          name="units"
          value={units}
          disabled={savingUnits}
          options={[
            { value: 'kg', label: t('unitsKg') },
            { value: 'lb', label: t('unitsLb') },
          ]}
          onChange={changeUnits}
        />
      )}

      <ChoiceGroup<Locale>
        legend={t('languageLabel')}
        name="locale"
        value={locale}
        options={[
          { value: 'en', label: t('languageEn') },
          { value: 'es', label: t('languageEs') },
        ]}
        onChange={changeLocale}
      />

      <LogoutButton />
    </div>
  );
}
