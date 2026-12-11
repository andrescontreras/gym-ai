'use client';

import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/shared/Input';
import { cn } from '@/lib/utils/cn';

type PasswordFieldProps = Omit<React.ComponentPropsWithoutRef<typeof Input>, 'type'>;

export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ id, label, className, disabled, required, ...props }, ref) => {
    const t = useTranslations('auth.password');
    const [visible, setVisible] = React.useState(false);
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    // The label is rendered here, not by Input, so the toggle can anchor to the input's top edge.
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-on-surface">
            {label}
            {required && <span aria-hidden className="text-error ml-1">*</span>}
          </label>
        )}

        <div className="relative">
          <Input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            disabled={disabled}
            required={required}
            className={cn('min-h-12 pr-12', className)}
            {...props}
          />

          <button
            type="button"
            aria-pressed={visible}
            aria-label={t('toggleVisibility')}
            disabled={disabled}
            onClick={() => setVisible((current) => !current)}
            className={cn(
              'absolute right-0 top-0 flex h-12 w-12 items-center justify-center',
              'rounded-md text-on-surface-variant transition-colors duration-normal',
              'hover:text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              'disabled:cursor-not-allowed disabled:opacity-50'
            )}
          >
            {visible ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
          </button>
        </div>
      </div>
    );
  }
);

PasswordField.displayName = 'PasswordField';
