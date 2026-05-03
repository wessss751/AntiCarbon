import { useEffect, useMemo, useState } from 'react';

import { useMutation, useQuery } from '@tanstack/react-query';

import { acknowledgeAlert, listAlerts, listThresholds, resolveAlert } from '../api/alerts';
import { listDevices } from '../api/devices';
import { exportMeasurementsCsv } from '../api/measurements';
import { listSensors } from '../api/sensors';
import { AlertFilters } from '../components/alerts/AlertFilters';
import { AlertRow } from '../components/alerts/AlertRow';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useSiteContext } from '../hooks/useSiteContext';
import type { AlertSeverity, AlertStatus } from '../types';

const PAGE_SIZE = 10;

function flatten<T>(items: T[][]): T[] {
  return items.flat();
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function Alerts() {
  const { pushToast } = useToast();
  const { selectedSiteId, sites } = useSiteContext();
  const [statusFilter, setStatusFilter] = useState<AlertStatus | 'all'>('all');
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'all'>('all');
  const [siteFilter, setSiteFilter] = useState<number | null>(selectedSiteId);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [expandedAlertId, setExpandedAlertId] = useState<number | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (selectedSiteId && siteFilter === null) {
      setSiteFilter(selectedSiteId);
    }
  }, [selectedSiteId, siteFilter]);

  const alertsQuery = useQuery({
    queryKey: ['alerts-page', siteFilter],
    queryFn: () => listAlerts({ site_id: siteFilter ?? undefined }),
  });

  const thresholdsQuery = useQuery({
    queryKey: ['alerts-page', 'thresholds', siteFilter],
    queryFn: () => listThresholds({ site_id: siteFilter ?? undefined }),
  });

  const devicesQuery = useQuery({
    queryKey: ['alerts-page', 'devices', siteFilter],
    enabled: Boolean(siteFilter),
    queryFn: () => listDevices({ site_id: siteFilter ?? undefined }),
  });

  const devices = devicesQuery.data ?? [];

  const sensorsQuery = useQuery({
    queryKey: ['alerts-page', 'sensors', devices.map((device) => device.id)],
    enabled: devices.length > 0,
    queryFn: async () => flatten(await Promise.all(devices.map((device) => listSensors({ device_id: device.id })))),
  });

  const acknowledgeMutation = useMutation({
    mutationFn: (alertId: number) => acknowledgeAlert(alertId),
    onSuccess: () => {
      alertsQuery.refetch();
      pushToast({ title: 'Alert acknowledged', description: 'Operators can continue triage.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to acknowledge alert', description: 'Please retry the action.', tone: 'critical' });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: (alertId: number) => resolveAlert(alertId),
    onSuccess: () => {
      alertsQuery.refetch();
      pushToast({ title: 'Alert resolved', description: 'The alert state has been updated.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to resolve alert', description: 'Please retry the action.', tone: 'critical' });
    },
  });

  const thresholdMap = useMemo(
    () => new Map((thresholdsQuery.data ?? []).map((threshold) => [threshold.id, threshold])),
    [thresholdsQuery.data],
  );

  const prefilteredAlerts = useMemo(() => {
    return (alertsQuery.data ?? []).filter((alert) => {
      const triggered = new Date(alert.triggered_at);
      if (severityFilter !== 'all' && alert.severity !== severityFilter) {
        return false;
      }
      if (fromDate && triggered < new Date(fromDate)) {
        return false;
      }
      if (toDate && triggered > new Date(`${toDate}T23:59:59`)) {
        return false;
      }
      return true;
    });
  }, [alertsQuery.data, fromDate, severityFilter, toDate]);

  const counts = useMemo(
    () => ({
      all: prefilteredAlerts.length,
      active: prefilteredAlerts.filter((alert) => alert.status === 'active').length,
      acknowledged: prefilteredAlerts.filter((alert) => alert.status === 'acknowledged').length,
      resolved: prefilteredAlerts.filter((alert) => alert.status === 'resolved').length,
    }),
    [prefilteredAlerts],
  );

  const filteredAlerts = useMemo(
    () => prefilteredAlerts.filter((alert) => (statusFilter === 'all' ? true : alert.status === statusFilter)),
    [prefilteredAlerts, statusFilter],
  );

  const pageCount = Math.max(1, Math.ceil(filteredAlerts.length / PAGE_SIZE));
  const paginatedAlerts = filteredAlerts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, severityFilter, siteFilter, fromDate, toDate]);

  const handleExport = async () => {
    try {
      const sensors = sensorsQuery.data ?? [];
      const preferredSensor = sensors.find((sensor) => sensor.sensor_type === 'co2' || sensor.sensor_type === 'CO2') ?? sensors[0];
      if (!preferredSensor) {
        pushToast({ title: 'No sensor available', description: 'Attach a sensor before exporting measurements.', tone: 'warning' });
        return;
      }

      const response = await exportMeasurementsCsv({ sensor_id: preferredSensor.id, format: 'csv' });
      downloadBlob(response.blob, response.filename);
      pushToast({ title: 'CSV exported', description: `Downloaded ${response.filename}.`, tone: 'success' });
    } catch (error) {
      pushToast({
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'The backend could not prepare the CSV file.',
        tone: 'critical',
      });
    }
  };

  if (alertsQuery.isLoading || thresholdsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-[520px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Alert Center" description="Review threshold breaches, acknowledge triage, and resolve incidents after remediation." />

      <AlertFilters
        counts={counts}
        severity={severityFilter}
        status={statusFilter}
        siteId={siteFilter}
        sites={sites}
        onSeverityChange={setSeverityFilter}
        onSiteChange={setSiteFilter}
        onStatusChange={setStatusFilter}
        onExport={handleExport}
      />

      <Card>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-text-primary">From</span>
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="h-11 rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none transition-colors hover:border-border-hover focus:border-border-hover"
              />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-medium text-text-primary">To</span>
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="h-11 rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none transition-colors hover:border-border-hover focus:border-border-hover"
              />
            </label>
          </div>
          <p className="text-sm text-text-secondary">Showing {filteredAlerts.length} alerts across {pageCount} page(s).</p>
        </div>

        {paginatedAlerts.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Sensor Type</th>
                    <th className="px-4 py-3">Site</th>
                    <th className="px-4 py-3">Value</th>
                    <th className="px-4 py-3">Triggered</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAlerts.map((alert) => {
                    const threshold = thresholdMap.get(alert.threshold_id);
                    const siteName = threshold ? sites.find((site) => site.id === threshold.site_id)?.name ?? '--' : '--';
                    const busy = acknowledgeMutation.isPending || resolveMutation.isPending;

                    return (
                      <AlertRow
                        key={alert.id}
                        alert={alert}
                        threshold={threshold}
                        siteName={siteName}
                        expanded={expandedAlertId === alert.id}
                        busy={busy}
                        onToggle={() => setExpandedAlertId((current) => (current === alert.id ? null : alert.id))}
                        onAcknowledge={alert.status === 'active' ? () => acknowledgeMutation.mutate(alert.id) : undefined}
                        onResolve={alert.status !== 'resolved' ? () => resolveMutation.mutate(alert.id) : undefined}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
              <p className="text-sm text-text-secondary">Page {page} of {pageCount}</p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                  Previous
                </Button>
                <Button variant="secondary" disabled={page === pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>
                  Next
                </Button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState title="No alerts match your filters" description="Adjust the status, severity, site or date range to broaden the incident search." />
        )}
      </Card>
    </div>
  );
}
