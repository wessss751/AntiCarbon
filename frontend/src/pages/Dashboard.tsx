import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, BrainCircuit, Thermometer, Waves, Wind } from 'lucide-react';

import { listAlerts, listThresholds, resolveAlert } from '../api/alerts';
import { listDevices } from '../api/devices';
import { getLatestMeasurements, listMeasurements } from '../api/measurements';
import { listPredictions } from '../api/predictions';
import { listSensors } from '../api/sensors';
import { SeverityBadge } from '../components/alerts/SeverityBadge';
import { CO2Chart } from '../components/charts/CO2Chart';
import { SparkLine } from '../components/charts/SparkLine';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useSiteContext } from '../hooks/useSiteContext';
import { useWebSocket } from '../hooks/useWebSocket';
import type { MeasurementRead, MQTTMeasurementPayload, PredictionRead, SensorRead } from '../types';
import { SENSOR_LABELS } from '../utils/constants';
import { formatClock, formatDate, formatNumber, formatPPM, formatRatioAsPercent, formatTimeAgo } from '../utils/formatters';

const KPI_ORDER = ['CO2', 'temperature', 'humidity'] as const;
const RANGE_TO_HOURS = {
  '1h': 1,
  '6h': 6,
  '24h': 24,
  '7d': 24 * 7,
} as const;

function flatten<T>(items: T[][]): T[] {
  return items.flat();
}

function pickPrimarySensors(sensors: SensorRead[]): Record<(typeof KPI_ORDER)[number], SensorRead | null> {
  return {
    CO2: sensors.find((sensor) => sensor.sensor_type === 'co2' || sensor.sensor_type === 'CO2') ?? null,
    temperature: sensors.find((sensor) => sensor.sensor_type === 'temperature') ?? null,
    humidity: sensors.find((sensor) => sensor.sensor_type === 'humidity') ?? null,
  };
}

function sortMeasurements(measurements: MeasurementRead[]): MeasurementRead[] {
  return [...measurements].sort(
    (left, right) => new Date(left.measured_at).getTime() - new Date(right.measured_at).getTime(),
  );
}

function computeTrend(measurements: MeasurementRead[]): number | null {
  const sorted = sortMeasurements(measurements);
  const latest = sorted[sorted.length - 1];
  if (!latest) {
    return null;
  }

  const targetTimestamp = new Date(latest.measured_at).getTime() - 60 * 60 * 1000;
  const comparison =
    [...sorted].reverse().find((measurement) => new Date(measurement.measured_at).getTime() <= targetTimestamp) ??
    sorted[0];

  return latest.value - comparison.value;
}

function buildSparkline(measurements: MeasurementRead[]) {
  return sortMeasurements(measurements).slice(-20).map((measurement) => ({
    label: formatClock(measurement.measured_at),
    value: measurement.value,
  }));
}

function buildHourlyAverages(measurements: MeasurementRead[]) {
  const accumulator = new Map<string, { total: number; count: number }>();

  measurements.forEach((measurement) => {
    const key = new Date(measurement.measured_at).toISOString().slice(0, 13);
    const current = accumulator.get(key) ?? { total: 0, count: 0 };
    accumulator.set(key, { total: current.total + measurement.value, count: current.count + 1 });
  });

  return new Map(
    Array.from(accumulator.entries()).map(([key, value]) => [key, value.total / value.count]),
  );
}

function computeForecastMetrics(predictions: PredictionRead[], measurements: MeasurementRead[]) {
  const actualByHour = buildHourlyAverages(measurements);

  const errors = predictions
    .map((prediction) => {
      const key = new Date(prediction.predicted_at).toISOString().slice(0, 13);
      const actual = actualByHour.get(key);
      return actual !== undefined ? actual - prediction.predicted_value : null;
    })
    .filter((value): value is number => value !== null);

  if (!errors.length) {
    return { mae: null, rmse: null };
  }

  const mae = errors.reduce((sum, error) => sum + Math.abs(error), 0) / errors.length;
  const rmse = Math.sqrt(errors.reduce((sum, error) => sum + error ** 2, 0) / errors.length);

  return { mae, rmse };
}

function estimateModelRuntime(predictions: PredictionRead[]): Date | null {
  const latest = predictions[predictions.length - 1];
  if (!latest) {
    return null;
  }

  const latestTimestamp = new Date(latest.predicted_at).getTime();
  return new Date(latestTimestamp - latest.horizon_hours * 60 * 60 * 1000);
}

function DashboardMetricCard({
  icon,
  label,
  unit,
  value,
  trend,
  sparkline,
  tone,
}: {
  icon: ReactNode;
  label: string;
  unit: string;
  value: string;
  trend: number | null;
  sparkline: Array<{ label: string; value: number }>;
  tone: 'green' | 'orange' | 'red';
}) {
  const borderTone = tone === 'red' ? 'border-l-critical' : tone === 'orange' ? 'border-l-warning' : 'border-l-highlight';

  return (
    <Card className={`border-l-2 ${borderTone}`} interactive>
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-text-secondary">
            <span className="text-sm">{icon}</span>
            <p className="label-muted">{label}</p>
          </div>
          <div className="mt-3 flex items-end gap-2">
            <p className="data-value">{value}</p>
            <span className="data-unit pb-1">{unit}</span>
          </div>
          <p className="mt-2 font-data text-xs text-text-secondary">
            {trend === null ? 'No trend yet' : `${trend >= 0 ? '+' : ''}${formatNumber(trend, 1)} vs 1h`}
          </p>
        </div>
        <div className="h-16 w-24">
          <SparkLine data={sparkline} color={tone === 'red' ? '#ef4444' : tone === 'orange' ? '#f97316' : '#4ade80'} />
        </div>
      </div>
    </Card>
  );
}

export function Dashboard() {
  const [selectedRange, setSelectedRange] = useState<'1h' | '6h' | '24h' | '7d'>('24h');
  const [liveCO2, setLiveCO2] = useState<MeasurementRead | null>(null);
  const { pushToast } = useToast();
  const { selectedSite, selectedSiteId, sitesQuery } = useSiteContext();

  const devicesQuery = useQuery({
    queryKey: ['devices', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listDevices({ site_id: selectedSiteId ?? undefined }),
  });

  const devices = devicesQuery.data ?? [];

  const sensorsQuery = useQuery({
    queryKey: ['dashboard', 'sensors', devices.map((device) => device.id)],
    enabled: devices.length > 0,
    queryFn: async () => flatten(await Promise.all(devices.map((device) => listSensors({ device_id: device.id })))),
  });

  const sensors = sensorsQuery.data ?? [];
  const primarySensors = useMemo(() => pickPrimarySensors(sensors), [sensors]);
  const co2Sensor = primarySensors.CO2;

  const latestMeasurementsQuery = useQuery({
    queryKey: ['dashboard', 'latest-measurements', devices.map((device) => device.id)],
    enabled: devices.length > 0,
    queryFn: async () => flatten(await Promise.all(devices.map((device) => getLatestMeasurements(device.id)))),
  });

  const latestMeasurements = latestMeasurementsQuery.data ?? [];
  const latestBySensorId = useMemo(
    () => new Map(latestMeasurements.map((measurement) => [measurement.sensor_id, measurement])),
    [latestMeasurements],
  );

  const historyQuery = useQuery({
    queryKey: ['dashboard', 'history', selectedRange, Object.values(primarySensors).map((sensor) => sensor?.id ?? null)],
    enabled: Object.values(primarySensors).some(Boolean),
    queryFn: async () => {
      const from = new Date(Date.now() - RANGE_TO_HOURS[selectedRange] * 60 * 60 * 1000).toISOString();
      const activeSensors = Object.values(primarySensors).filter((sensor): sensor is SensorRead => Boolean(sensor));
      const entries = await Promise.all(
        activeSensors.map((sensor) =>
          listMeasurements({
            sensor_id: sensor.id,
            from,
            limit: selectedRange === '7d' ? 500 : 240,
          }),
        ),
      );

      return activeSensors.reduce<Record<string, MeasurementRead[]>>((accumulator, sensor, index) => {
        accumulator[sensor.sensor_type] = sortMeasurements(entries[index]);
        return accumulator;
      }, {});
    },
  });

  const thresholdsQuery = useQuery({
    queryKey: ['dashboard', 'thresholds', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listThresholds({ site_id: selectedSiteId ?? undefined }),
  });

  const alertsQuery = useQuery({
    queryKey: ['dashboard', 'alerts', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listAlerts({ site_id: selectedSiteId ?? undefined }),
  });

  const predictionsQuery = useQuery({
    queryKey: ['dashboard', 'predictions', co2Sensor?.id],
    enabled: Boolean(co2Sensor?.id),
    queryFn: () => listPredictions({ sensor_id: co2Sensor?.id, horizon: 24 }),
  });

  const resolveAlertMutation = useMutation({
    mutationFn: (alertId: number) => resolveAlert(alertId),
    onSuccess: () => {
      alertsQuery.refetch();
      pushToast({ title: 'Alert resolved', description: 'The alert has been marked as resolved.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to resolve alert', description: 'Please try again.', tone: 'critical' });
    },
  });

  const thresholdsBySensorType = useMemo(
    () => new Map((thresholdsQuery.data ?? []).map((threshold) => [threshold.sensor_type, threshold])),
    [thresholdsQuery.data],
  );

  const co2History = (historyQuery.data?.CO2 ?? []) as MeasurementRead[];

  useWebSocket<MQTTMeasurementPayload>(co2Sensor?.device_id ?? null, {
    enabled: Boolean(co2Sensor?.device_id),
    onMessage: (payload) => {
      if (!co2Sensor || typeof payload.co2 !== 'number') {
        return;
      }

      setLiveCO2({
        id: Date.now(),
        sensor_id: co2Sensor.id,
        value: payload.co2,
        measured_at: payload.timestamp ?? new Date().toISOString(),
        is_anomaly: false,
        anomaly_score: null,
      });
    },
  });

  const chartMeasurements = useMemo(() => {
    if (!liveCO2) {
      return co2History;
    }

    const historyWithoutDuplicate = co2History.filter((measurement) => measurement.measured_at !== liveCO2.measured_at);
    return sortMeasurements([...historyWithoutDuplicate, liveCO2]);
  }, [co2History, liveCO2]);

  const alerts = alertsQuery.data ?? [];
  const activeAlerts = alerts.filter((alert) => alert.status === 'active');
  const recentAlerts = alerts.slice(0, 5);
  const predictions = predictionsQuery.data ?? [];

  const forecastMetrics = computeForecastMetrics(predictions, co2History);
  const modelRuntime = estimateModelRuntime(predictions);
  const nextModelRun = modelRuntime ? new Date(modelRuntime.getTime() + 24 * 60 * 60 * 1000) : null;
  const averageConfidence = predictions.length
    ? predictions.reduce((sum, prediction) => sum + prediction.confidence_score, 0) / predictions.length
    : null;

  const kpiCards = KPI_ORDER.map((sensorType) => {
    const sensor = primarySensors[sensorType];
    const measurement = sensor
      ? (latestBySensorId.get(sensor.id) ?? (sensorType === 'CO2' ? liveCO2 ?? undefined : undefined))
      : undefined;
    const history = sensor ? (historyQuery.data?.[sensor.sensor_type] ?? []) : [];
    const threshold = thresholdsBySensorType.get(sensorType);
    const tone: 'green' | 'orange' | 'red' =
      measurement && threshold && ((threshold.max_value !== null && measurement.value > threshold.max_value) || (threshold.min_value !== null && measurement.value < threshold.min_value))
        ? 'red'
        : measurement && sensor && (measurement.value > sensor.max_range * 0.8 || measurement.value < sensor.min_range * 1.2)
          ? 'orange'
          : 'green';

    return {
      label: SENSOR_LABELS[sensorType],
      value: measurement ? (sensorType === 'CO2' ? formatPPM(measurement.value) : formatNumber(measurement.value, 1)) : '--',
      unit: sensor?.unit ?? (sensorType === 'CO2' ? 'ppm' : sensorType === 'humidity' ? '%' : 'C'),
      trend: computeTrend(history),
      sparkline: buildSparkline(history),
      tone,
      icon:
        sensorType === 'CO2' ? <Wind className="h-4 w-4" /> : sensorType === 'temperature' ? <Thermometer className="h-4 w-4" /> : <Waves className="h-4 w-4" />,
    };
  });

  const isLoading = sitesQuery.isLoading || devicesQuery.isLoading || sensorsQuery.isLoading || latestMeasurementsQuery.isLoading;
  const hasError = sitesQuery.isError || devicesQuery.isError || sensorsQuery.isError || latestMeasurementsQuery.isError;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-36 w-full" />
          ))}
        </div>
        <Skeleton className="h-[360px] w-full" />
        <div className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (hasError) {
    return <EmptyState title="Dashboard unavailable" description="The telemetry workspace could not be loaded from the API." tone="error" />;
  }

  if (!selectedSiteId || !selectedSite) {
    return <EmptyState title="No site selected" description="Select a site from the top bar to load live telemetry and AI insights." />;
  }

  if (!devices.length || !sensors.length) {
    return <EmptyState title="No telemetry yet" description="Create a device and attach sensors to unlock the dashboard experience." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Dashboard"
        description={`Live carbon telemetry for ${selectedSite.name}. Values update as the backend ingests MQTT packets.`}
        meta={
          <>
            <SeverityBadge severity={activeAlerts.some((alert) => alert.severity === 'critical') ? 'critical' : activeAlerts.length ? 'warning' : 'info'} />
            <span className="rounded-full border border-border px-3 py-1 font-data text-xs text-text-secondary">{activeAlerts.length} active alerts</span>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => (
          <DashboardMetricCard key={card.label} {...card} />
        ))}
        <Card className="border-l-2 border-l-critical" interactive>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-text-secondary">
                <AlertTriangle className="h-4 w-4" />
                <p className="label-muted">Active Alerts</p>
              </div>
              <div className="mt-3 flex items-end gap-2">
                <p className="data-value">{activeAlerts.length}</p>
                <span className="data-unit pb-1">open</span>
              </div>
              <p className="mt-2 text-xs text-text-secondary">{recentAlerts.length} recent events in current view</p>
            </div>
            <div className="h-16 w-24">
              <SparkLine
                data={recentAlerts.map((alert, index) => ({ label: String(index + 1), value: index + 1 }))}
                color="#ef4444"
              />
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CO2Chart data={chartMeasurements} selectedRange={selectedRange} onRangeChange={setSelectedRange} />
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
        <Card title="Recent Alerts" eyebrow="Incidents" action={<span className="font-data text-xs text-text-muted">Latest 5</span>}>
          <div className="space-y-3">
            {recentAlerts.length ? (
              recentAlerts.map((alert) => {
                const threshold = (thresholdsQuery.data ?? []).find((item) => item.id === alert.threshold_id);
                return (
                  <div key={alert.id} className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-page/60 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <SeverityBadge severity={alert.severity} />
                        <p className="truncate text-sm font-medium text-text-primary">
                          {threshold ? SENSOR_LABELS[threshold.sensor_type] : `Alert #${alert.id}`}
                        </p>
                      </div>
                      <p className="mt-2 text-sm text-text-secondary">Triggered {formatTimeAgo(alert.triggered_at)}</p>
                    </div>
                    {alert.status !== 'resolved' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={resolveAlertMutation.isPending}
                        onClick={() => resolveAlertMutation.mutate(alert.id)}
                      >
                        Resolve
                      </Button>
                    ) : (
                      <span className="text-xs text-text-muted">Resolved</span>
                    )}
                  </div>
                );
              })
            ) : (
              <EmptyState title="No alerts in scope" description="When a threshold breach happens it will appear here immediately." />
            )}
          </div>
        </Card>

        <Card title="AI Status" eyebrow="Prophet + Isolation Forest">
          <div className="space-y-5">
            <div className="rounded-2xl border border-border bg-page/60 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="label-muted">Model runtime estimate</p>
                  <p className="mt-2 font-data text-2xl font-semibold text-text-primary">{modelRuntime ? formatDate(modelRuntime, 'dd MMM, HH:mm') : '--'}</p>
                </div>
                <BrainCircuit className="h-5 w-5 text-highlight" />
              </div>
              <p className="mt-3 text-sm text-text-secondary">
                Next scheduled retrain {nextModelRun ? formatTimeAgo(nextModelRun) : 'unavailable'}.
              </p>
              {predictions.length ? (
                <p className="mt-2 text-xs text-text-muted">Current source: {predictions[predictions.length - 1]?.model_type}</p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">MAE</p>
                <p className="mt-2 font-data text-xl font-semibold text-text-primary">{forecastMetrics.mae !== null ? formatPPM(forecastMetrics.mae) : '--'}</p>
              </div>
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">RMSE</p>
                <p className="mt-2 font-data text-xl font-semibold text-text-primary">{forecastMetrics.rmse !== null ? formatPPM(forecastMetrics.rmse) : '--'}</p>
              </div>
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">Avg Confidence</p>
                <p className="mt-2 font-data text-xl font-semibold text-text-primary">{averageConfidence !== null ? formatRatioAsPercent(averageConfidence, 0) : '--'}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-page/60 p-4 text-sm text-text-secondary">
              <p className="text-text-primary">Anomalies detected in visible CO2 range</p>
              <p className="mt-2 font-data text-2xl font-semibold text-text-primary">
                {co2History.filter((measurement) => measurement.is_anomaly).length}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
