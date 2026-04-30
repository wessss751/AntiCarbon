import type { HTMLAttributes, ReactNode } from 'react';

import { cn } from '../../utils/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  interactive?: boolean;
  padded?: boolean;
}

export function Card({
  action,
  children,
  className,
  eyebrow,
  interactive = false,
  padded = true,
  title,
  ...props
}: CardProps) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-border bg-card text-text-primary transition-all duration-150',
        interactive && 'surface-hover',
        padded && 'p-5',
        className,
      )}
      {...props}
    >
      {(eyebrow || title || action) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div className="space-y-1">
            {eyebrow ? <p className="label-muted">{eyebrow}</p> : null}
            {title ? <h2 className="text-base font-semibold text-text-primary">{title}</h2> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      )}
      {children}
    </section>
  );
}
