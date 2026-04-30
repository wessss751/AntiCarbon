import type { ButtonHTMLAttributes } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';

interface ToggleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
}

export function Toggle({ checked, className, label, onCheckedChange, ...props }: ToggleProps) {
  const { t } = useI18n();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={cn('inline-flex items-center gap-3', className)}
      onClick={() => onCheckedChange(!checked)}
      {...props}
    >
      <span
        className={cn(
          'relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-150',
          checked ? 'border-success/50 bg-success/20' : 'border-border bg-page',
        )}
      >
        <span
          className={cn(
            'absolute left-0.5 h-[18px] w-[18px] rounded-full bg-white transition-transform duration-150',
            checked && 'translate-x-5',
          )}
        />
      </span>
      {label ? <span className="text-sm text-text-secondary">{t(label)}</span> : null}
    </button>
  );
}
