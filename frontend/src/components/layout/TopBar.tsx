import type { ReactNode } from 'react';

import { Bell, Languages, MoonStar, Radio, SunMedium } from 'lucide-react';

import { useI18n } from '../../i18n/I18nProvider';
import { useTheme } from '../../theme/ThemeProvider';
import type { SiteRead } from '../../types';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Select } from '../ui/Select';

interface TopBarProps {
  sites: SiteRead[];
  selectedSiteId: number | null;
  onSelectSite: (siteId: number | null) => void;
  liveConnected: boolean;
  unreadCount: number;
}

function ControlChip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-semibold uppercase tracking-[0.16em] transition-colors',
        active
          ? 'border-primary bg-primary text-slate-950'
          : 'border-border bg-page text-text-secondary hover:border-border-hover hover:text-text-primary',
      )}
    >
      {children}
    </button>
  );
}

export function TopBar({ liveConnected, onSelectSite, selectedSiteId, sites, unreadCount }: TopBarProps) {
  const { language, setLanguage, t } = useI18n();
  const { theme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-page/92 px-4 backdrop-blur-md md:px-8">
      <div className="flex min-h-20 flex-wrap items-center justify-between gap-4 py-4">
        <div className="flex min-w-[260px] flex-1 items-center gap-4">
          <div className="w-full max-w-sm">
            <Select
              aria-label={t('Select site')}
              value={selectedSiteId ?? ''}
              onChange={(event) => onSelectSite(event.target.value ? Number(event.target.value) : null)}
              options={sites.map((site) => ({ label: site.name, value: site.id }))}
              placeholder="Select site"
            />
          </div>
          <div className="hidden items-center gap-2 lg:flex">
            <Badge tone={liveConnected ? 'success' : 'neutral'} dot>
              {liveConnected ? 'Live telemetry active' : 'Waiting for telemetry'}
            </Badge>
            <Badge tone="info">
              {t('Alert queue')} {unreadCount}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs text-text-secondary md:flex">
            <Radio className={cn('h-3.5 w-3.5', liveConnected ? 'text-success' : 'text-text-muted')} />
            <span>{liveConnected ? t('Live stream connected') : t('Disconnected')}</span>
          </div>

          <div className="flex items-center gap-2 rounded-md border border-border bg-card px-2 py-2">
            <Languages className="h-4 w-4 text-text-secondary" />
            <ControlChip active={language === 'en'} onClick={() => setLanguage('en')}>
              EN
            </ControlChip>
            <ControlChip active={language === 'fr'} onClick={() => setLanguage('fr')}>
              FR
            </ControlChip>
          </div>

          <div className="flex items-center gap-2 rounded-md border border-border bg-card px-2 py-2">
            <ControlChip active={theme === 'dark'} onClick={() => setTheme('dark')}>
              <MoonStar className="h-3.5 w-3.5" />
              {t('Dark mode')}
            </ControlChip>
            <ControlChip active={theme === 'light'} onClick={() => setTheme('light')}>
              <SunMedium className="h-3.5 w-3.5" />
              {t('Light mode')}
            </ControlChip>
          </div>

          <div className="relative flex h-11 w-11 items-center justify-center rounded-md border border-border bg-card text-text-secondary">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-critical px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
