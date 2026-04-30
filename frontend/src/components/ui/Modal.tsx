import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { X } from 'lucide-react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';
import { Button } from './Button';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  position?: 'center' | 'right';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const sizeClasses = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export function Modal({
  children,
  description,
  footer,
  onClose,
  open,
  position = 'center',
  size = 'md',
  title,
}: ModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEscape);
    };
  }, [onClose, open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-sm">
      <button className="absolute inset-0 cursor-default" aria-label={t('Close modal')} onClick={onClose} />
      <div
        className={cn(
          'relative z-10 flex w-full p-4 md:p-6',
          position === 'center' ? 'items-center justify-center' : 'items-stretch justify-end',
        )}
      >
        <div
          className={cn(
            'flex w-full flex-col overflow-hidden rounded-md border border-border bg-card text-text-primary shadow-modal',
            position === 'center' ? sizeClasses[size] : 'ml-auto h-full max-w-2xl',
          )}
        >
          <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div className="space-y-1">
              <p className="label-muted">{t('Panel')}</p>
              <h2 className="text-lg font-semibold text-text-primary">{t(title)}</h2>
              {description ? <p className="text-sm text-text-secondary">{t(description)}</p> : null}
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('Close modal')}>
              <X className="h-4 w-4" />
            </Button>
          </header>
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer ? <footer className="border-t border-border px-5 py-4">{footer}</footer> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
