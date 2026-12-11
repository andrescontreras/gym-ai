import type { ReactNode } from 'react';
import { Card } from '@/components/shared/Card';

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="flex w-full flex-1 items-center justify-center px-4 py-8">
      <Card padding="md" className="w-full max-w-[480px] sm:p-8">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-on-surface">{title}</h1>
          {subtitle && (
            <p className="mt-1 text-sm text-on-surface-variant">{subtitle}</p>
          )}
        </header>

        {children}

        {footer && (
          <footer className="mt-6 border-t border-surface-variant/50 pt-4 text-center text-sm text-on-surface-variant">
            {footer}
          </footer>
        )}
      </Card>
    </div>
  );
}
