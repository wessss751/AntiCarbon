import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border-primary bg-primary text-slate-950 hover:border-highlight hover:bg-primary/85',
  secondary: 'border-border bg-panel/70 text-text-primary hover:border-border-hover hover:bg-card-hover',
  ghost: 'border-transparent bg-transparent text-text-secondary hover:border-border hover:bg-card-hover hover:text-text-primary',
  danger: 'border-critical/40 bg-critical/10 text-critical hover:border-critical hover:bg-critical/15',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-5 text-sm',
  icon: 'h-10 w-10 px-0',
};

function LoadingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 120, 240].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 rounded-full bg-current opacity-70 animate-pulse"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

export function Button({
  children,
  className,
  disabled,
  leadingIcon,
  loading = false,
  size = 'md',
  trailingIcon,
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  const { t } = useI18n();

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md border font-medium transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {loading ? <LoadingDots /> : leadingIcon}
      <span>{typeof children === 'string' ? t(children) : children}</span>
      {!loading ? trailingIcon : null}
    </button>
  );
}
