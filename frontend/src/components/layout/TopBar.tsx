import { Bell, Radio } from 'lucide-react';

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

export function TopBar({ liveConnected, onSelectSite, selectedSiteId, sites, unreadCount }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-20 items-center border-b border-border bg-page/95 px-4 backdrop-blur-md md:px-8">
      <div className="flex w-full items-center justify-between gap-4">
        <div className="w-full max-w-xs">
          <Select
            aria-label="Select site"
            value={selectedSiteId ?? ''}
            onChange={(event) => onSelectSite(event.target.value ? Number(event.target.value) : null)}
            options={sites.map((site) => ({ label: site.name, value: site.id }))}
            placeholder="Select site"
          />
        </div>

        <div className="flex items-center gap-3">
          <Badge tone={liveConnected ? 'success' : 'neutral'} dot>
            <span className="normal-case tracking-normal">{liveConnected ? 'Live stream connected' : 'Disconnected'}</span>
          </Badge>
          <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-card text-text-secondary">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            ) : null}
          </div>
          <div className={cn('hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-text-secondary md:flex')}>
            <Radio className={cn('h-3.5 w-3.5', liveConnected ? 'text-success' : 'text-text-muted')} />
            <span>{liveConnected ? 'Live telemetry active' : 'Waiting for telemetry'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
