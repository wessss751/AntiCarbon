import { ChevronDown, CheckCheck, ShieldCheck } from 'lucide-react';

import type { AlertRead, AlertThresholdRead, MeasurementRead } from '../../types';
import { ALERT_STATUS_LABELS, SENSOR_LABELS } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { formatDate, formatPPM, formatTimeAgo } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { SeverityBadge } from './SeverityBadge';

interface AlertRowProps {
  alert: AlertRead;
  threshold?: AlertThresholdRead;
  measurement?: MeasurementRead | null;
  siteName?: string | null;
  expanded: boolean;
  busy?: boolean;
  onToggle: () => void;
  onAcknowledge?: () => void;
  onResolve?: () => void;
}

export function AlertRow({
  alert,
  busy = false,
  expanded,
  measurement,
  onAcknowledge,
  onResolve,
  onToggle,
  siteName,
  threshold,
}: AlertRowProps) {
  const rowTone = alert.severity === 'critical' ? 'border-l-critical bg-critical/5' : alert.severity === 'warning' ? 'border-l-warning bg-warning/5' : 'border-l-info bg-info/5';

  return (
    <>
      <tr className={cn('cursor-pointer border-b border-border border-l-2 transition-colors duration-150 hover:bg-card-hover', rowTone)} onClick={onToggle}>
        <td className="px-4 py-4"><SeverityBadge severity={alert.severity} /></td>
        <td className="px-4 py-4 text-sm text-text-primary">{threshold ? SENSOR_LABELS[threshold.sensor_type] : `Measurement #${alert.measurement_id}`}</td>
        <td className="px-4 py-4 text-sm text-text-secondary">{siteName ?? '--'}</td>
        <td className="px-4 py-4 font-data text-sm text-text-primary">{measurement ? formatPPM(measurement.value) : `#${alert.measurement_id}`}</td>
        <td className="px-4 py-4 text-sm text-text-secondary">
          <div>{formatDate(alert.triggered_at, 'dd MMM yyyy, HH:mm')}</div>
          <div className="mt-1 text-xs text-text-muted">{formatTimeAgo(alert.triggered_at)}</div>
        </td>
        <td className="px-4 py-4 text-sm text-text-secondary">{ALERT_STATUS_LABELS[alert.status]}</td>
        <td className="px-4 py-4">
          <div className="flex items-center justify-end gap-2" onClick={(event) => event.stopPropagation()}>
            {alert.status === 'active' ? (
              <Button size="sm" variant="ghost" loading={busy} onClick={onAcknowledge} leadingIcon={<CheckCheck className="h-4 w-4" />}>
                Acknowledge
              </Button>
            ) : null}
            {alert.status !== 'resolved' ? (
              <Button size="sm" variant="secondary" loading={busy} onClick={onResolve} leadingIcon={<ShieldCheck className="h-4 w-4" />}>
                Resolve
              </Button>
            ) : null}
            <Button size="icon" variant="ghost" className="h-9 w-9" onClick={onToggle}>
              <ChevronDown className={cn('h-4 w-4 transition-transform duration-150', expanded && 'rotate-180')} />
            </Button>
          </div>
        </td>
      </tr>
      {expanded ? (
        <tr className="border-b border-border bg-page/60">
          <td colSpan={7} className="px-4 py-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="label-muted">Measurement</p>
                <p className="mt-2 font-data text-xl font-semibold text-text-primary">{measurement ? `${formatPPM(measurement.value)} ppm` : `#${alert.measurement_id}`}</p>
                <p className="mt-2 text-sm text-text-secondary">Anomaly flag: {measurement ? String(measurement.is_anomaly) : 'Unavailable'}</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="label-muted">Threshold</p>
                <p className="mt-2 text-sm text-text-primary">
                  {threshold ? `${threshold.min_value ?? '--'} to ${threshold.max_value ?? '--'} ppm` : 'Threshold details unavailable'}
                </p>
                <p className="mt-2 text-sm text-text-secondary">Sensor: {threshold ? SENSOR_LABELS[threshold.sensor_type] : '--'}</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="label-muted">Lifecycle</p>
                <p className="mt-2 text-sm text-text-primary">Triggered {formatDate(alert.triggered_at, 'dd MMM yyyy, HH:mm')}</p>
                <p className="mt-2 text-sm text-text-secondary">
                  Resolved {alert.resolved_at ? formatDate(alert.resolved_at, 'dd MMM yyyy, HH:mm') : 'Pending'}
                </p>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
