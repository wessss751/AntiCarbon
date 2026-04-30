import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../utils/cn';
import { Button } from './Button';

type ToastTone = 'default' | 'success' | 'warning' | 'critical' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (input: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneClasses: Record<ToastTone, string> = {
  default: 'border-border bg-card',
  success: 'border-success/30 bg-success/10',
  warning: 'border-warning/30 bg-warning/10',
  critical: 'border-critical/30 bg-critical/10',
  info: 'border-info/30 bg-info/10',
};

const toneIcons: Record<ToastTone, ReactNode> = {
  default: <Info className="h-4 w-4 text-text-secondary" />,
  success: <CheckCircle2 className="h-4 w-4 text-success" />,
  warning: <TriangleAlert className="h-4 w-4 text-warning" />,
  critical: <AlertCircle className="h-4 w-4 text-critical" />,
  info: <Info className="h-4 w-4 text-info" />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const { t } = useI18n();

  const dismissToast = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((input: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setItems((current) => [...current, { ...input, id }]);
  }, []);

  useEffect(() => {
    if (!items.length) {
      return undefined;
    }

    const timers = items.map((item) =>
      window.setTimeout(() => {
        dismissToast(item.id);
      }, 4200),
    );

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [dismissToast, items]);

  const value = useMemo(
    () => ({
      pushToast,
      dismissToast,
    }),
    [dismissToast, pushToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-3">
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              'pointer-events-auto rounded-md border px-4 py-3 shadow-modal',
              toneClasses[item.tone],
            )}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5">{toneIcons[item.tone]}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text-primary">{t(item.title)}</p>
                {item.description ? <p className="mt-1 text-sm text-text-secondary">{t(item.description)}</p> : null}
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => dismissToast(item.id)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }

  return context;
}
