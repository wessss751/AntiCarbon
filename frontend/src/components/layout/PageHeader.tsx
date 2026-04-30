import type { ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  meta?: ReactNode;
}

export function PageHeader({ action, description, meta, title }: PageHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="label-muted">{t('Workspace')}</p>
        <h1 className="mt-2 text-2xl font-semibold text-text-primary">{t(title)}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-text-secondary">{t(description)}</p> : null}
        {meta ? <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
