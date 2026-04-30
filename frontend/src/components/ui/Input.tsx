import { forwardRef } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

import { cn } from '../../utils/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftAddon?: ReactNode;
  rightAddon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, error, hint, label, leftAddon, rightAddon, ...props },
  ref,
) {
  return (
    <label className="block space-y-2">
      {label ? <span className="text-sm font-medium text-text-primary">{label}</span> : null}
      <div
        className={cn(
          'flex h-11 items-center rounded-xl border bg-page px-3 transition-colors duration-150',
          error ? 'border-critical/60' : 'border-border focus-within:border-border-hover hover:border-border-hover',
        )}
      >
        {leftAddon ? <span className="mr-2 text-text-secondary">{leftAddon}</span> : null}
        <input
          ref={ref}
          className={cn(
            'h-full w-full border-none bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted',
            className,
          )}
          {...props}
        />
        {rightAddon ? <span className="ml-2 flex shrink-0 items-center">{rightAddon}</span> : null}
      </div>
      {error ? <p className="text-xs text-critical">{error}</p> : null}
      {!error && hint ? <p className="text-xs text-text-muted">{hint}</p> : null}
    </label>
  );
});
