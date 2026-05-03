import { forwardRef } from 'react';
import type { ReactNode, SelectHTMLAttributes } from 'react';

import { ChevronDown } from 'lucide-react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';

export interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
  rightAddon?: ReactNode;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, error, hint, label, options, placeholder, rightAddon, ...props },
  ref,
) {
  const { t } = useI18n();

  return (
    <label className="block space-y-2">
      {label ? <span className="text-sm font-medium text-text-primary">{t(label)}</span> : null}
      <div
        className={cn(
          'relative flex h-11 items-center rounded-md border bg-page px-3 transition-colors duration-150',
          error ? 'border-critical/60' : 'border-border focus-within:border-border-hover hover:border-border-hover',
        )}
      >
        <select
          ref={ref}
          className={cn(
            'h-full w-full appearance-none border-none bg-transparent pr-10 text-sm text-text-primary outline-none',
            className,
          )}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled>
              {t(placeholder)}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {t(option.label)}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3 flex items-center gap-2 text-text-secondary">
          {rightAddon}
          <ChevronDown className="h-4 w-4" />
        </span>
      </div>
      {error ? <p className="text-xs text-critical">{t(error)}</p> : null}
      {!error && hint ? <p className="text-xs text-text-muted">{t(hint)}</p> : null}
    </label>
  );
});
