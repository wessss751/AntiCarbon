import { Download } from 'lucide-react';

import type { AlertSeverity, AlertStatus, SiteRead } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

interface AlertFiltersProps {
  counts: Record<'all' | AlertStatus, number>;
  severity: AlertSeverity | 'all';
  status: AlertStatus | 'all';
  siteId: number | null;
  sites: SiteRead[];
  onSeverityChange: (severity: AlertSeverity | 'all') => void;
  onSiteChange: (siteId: number | null) => void;
  onStatusChange: (status: AlertStatus | 'all') => void;
  onExport: () => void;
}

const severityOptions: Array<AlertSeverity | 'all'> = ['all', 'critical', 'warning', 'info'];
const statusOptions: Array<AlertStatus | 'all'> = ['all', 'active', 'acknowledged', 'resolved'];

export function AlertFilters({
  counts,
  onExport,
  onSeverityChange,
  onSiteChange,
  onStatusChange,
  severity,
  siteId,
  sites,
  status,
}: AlertFiltersProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {statusOptions.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onStatusChange(option)}
              className={status === option ? 'rounded-full bg-primary px-3 py-2 text-xs font-medium text-white' : 'rounded-full border border-border bg-page px-3 py-2 text-xs font-medium text-text-secondary hover:border-border-hover hover:text-text-primary'}
            >
              {option === 'all' ? 'All' : option}
              <span className="ml-2 text-text-muted">{counts[option === 'all' ? 'all' : option]}</span>
            </button>
          ))}
        </div>
        <Button variant="secondary" leadingIcon={<Download className="h-4 w-4" />} onClick={onExport}>
          Export CSV
        </Button>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex flex-wrap items-center gap-2">
          {severityOptions.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onSeverityChange(option)}
              className={severity === option ? 'rounded-full bg-card-hover px-3 py-2 text-xs font-medium text-text-primary ring-1 ring-border-hover' : 'rounded-full border border-border bg-page px-3 py-2 text-xs font-medium text-text-secondary hover:border-border-hover hover:text-text-primary'}
            >
              {option === 'all' ? 'All severities' : option}
            </button>
          ))}
        </div>
        <div className="w-full md:ml-auto md:max-w-xs">
          <Select
            label="Site"
            value={siteId ?? ''}
            onChange={(event) => onSiteChange(event.target.value ? Number(event.target.value) : null)}
            options={sites.map((site) => ({ label: site.name, value: site.id }))}
            placeholder="All sites"
            rightAddon={counts.all ? <Badge tone="neutral">{counts.all}</Badge> : undefined}
          />
        </div>
      </div>
    </div>
  );
}
