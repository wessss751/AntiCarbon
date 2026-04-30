import type { HTMLAttributes, ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'critical' | 'info';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
  icon?: ReactNode;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'border-border bg-white/5 text-text-secondary',
  success: 'border-success/30 bg-success/15 text-success',
  warning: 'border-warning/30 bg-warning/15 text-warning',
  critical: 'border-critical/30 bg-critical/15 text-critical',
  info: 'border-info/30 bg-info/15 text-info',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-text-muted',
  success: 'bg-success',
  warning: 'bg-warning',
  critical: 'bg-critical',
  info: 'bg-info',
};

export function Badge({ children, className, dot = false, icon, tone = 'neutral', ...props }: BadgeProps) {
  const { t } = useI18n();

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.18em]',
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full', dotClasses[tone])} /> : icon}
      <span>{typeof children === 'string' ? t(children) : children}</span>
    </span>
  );
}
