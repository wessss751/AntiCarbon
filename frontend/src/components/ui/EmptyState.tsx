import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  action?: ReactNode;
  tone?: 'default' | 'error';
  className?: string;
}

export function EmptyState({
  action,
  className,
  description,
  icon: Icon = Inbox,
  title,
  tone = 'default',
}: EmptyStateProps) {
  const { t } = useI18n();

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-10 text-center',
        tone === 'error' ? 'border-critical/30 bg-critical/5' : 'border-border bg-page/40',
        className,
      )}
    >
      <div
        className={cn(
          'mb-4 flex h-12 w-12 items-center justify-center rounded-md border',
          tone === 'error' ? 'border-critical/30 bg-critical/10 text-critical' : 'border-border bg-card text-text-secondary',
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-text-primary">{t(title)}</h3>
      <p className="mt-2 max-w-md text-sm text-text-secondary">{t(description)}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
