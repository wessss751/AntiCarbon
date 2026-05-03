import { useEffect, useMemo, useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { Radio, RefreshCcw, TimerReset } from 'lucide-react';

import { listThresholds } from '../api/alerts';
import { listDevices } from '../api/devices';
import { getLatestMeasurements, listMeasurements } from '../api/measurements';
import { listSensors } from '../api/sensors';
import { GaugeBar } from '../components/charts/GaugeBar';
import { SparkLine } from '../components/charts/SparkLine';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useSiteContext } from '../hooks/useSiteContext';
import { useWebSocket } from '../hooks/useWebSocket';
import type { MeasurementRead, MQTTMeasurementPayload, SensorRead } from '../types';
import { SENSOR_LABELS } from '../utils/constants';
import { cn } from '../utils/cn';
import { formatNumber, formatSensorValue, formatTimeAgo } from '../utils/formatters';

function sortMeasurements(measurements: MeasurementRead[]) {
  return [...measurements].sort(
    (left, right) => new Date(left.measured_at).getTime() - new Date(right.measured_at).getTime(),
  );
}

function getSensorStatus(sensor: SensorRead, value: number | null | undefined, safeMin?: number | null, safeMax?: number | null) {
  if (value === null || value === undefined) {
    return { label: 'Waiting', tone: 'neutral' as const };
  }

  const lower = safeMin ?? sensor.min_range;
  const upper = safeMax ?? sensor.max_range;

  if (value < lower || value > upper) {
    return { label: 'Critical', tone: 'critical' as const };
  }

  if (
    value < sensor.min_range + (sensor.max_range - sensor.min_range) * 0.15 ||
    value > sensor.max_range - (sensor.max_range - sensor.min_range) * 0.15
  ) {
    return { label: 'Warning', tone: 'warning' as const };
  }

  return { label: 'Normal', tone: 'success' as const };
}

export function LiveFeed() {
  const { selectedSite, selectedSiteId } = useSiteContext();
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);
  const [liveMeasurements, setLiveMeasurements] = useState<Record<number, MeasurementRead>>({});
  const [now, setNow] = useState(Date.now());

  const devicesQuery = useQuery({
    queryKey: ['live', 'devices', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listDevices({ site_id: selectedSiteId ?? undefined }),
  });

  const devices = devicesQuery.data ?? [];

  useEffect(() => {
    if (!devices.length) {
      setSelectedDeviceId(null);
      return;
    }

    if (!selectedDeviceId || !devices.some((device) => device.id === selectedDeviceId)) {
      setSelectedDeviceId(devices[0].id);
    }
  }, [devices, selectedDeviceId]);

  const sensorsQuery = useQuery({
    queryKey: ['live', 'sensors', selectedDeviceId],
    enabled: Boolean(selectedDeviceId),
    queryFn: () => listSensors({ device_id: selectedDeviceId ?? undefined }),
  });

  const sensors = sensorsQuery.data ?? [];
  const sensorByType = useMemo(() => new Map(sensors.map((sensor) => [sensor.sensor_type, sensor])), [sensors]);

  const latestMeasurementsQuery = useQuery({
    queryKey: ['live', 'latest', selectedDeviceId],
    enabled: Boolean(selectedDeviceId),
    queryFn: () => getLatestMeasurements(selectedDeviceId ?? 0),
  });

  const measurementHistoryQuery = useQuery({
    queryKey: ['live', 'history', sensors.map((sensor) => sensor.id)],
    enabled: sensors.length > 0,
    queryFn: async () => {
      const entries = await Promise.all(sensors.map((sensor) => listMeasurements({ sensor_id: sensor.id, limit: 10 })));
      return sensors.reduce<Record<number, MeasurementRead[]>>((accumulator, sensor, index) => {
        accumulator[sensor.id] = sortMeasurements(entries[index]);
        return accumulator;
      }, {});
    },
  });

  const thresholdsQuery = useQuery({
    queryKey: ['live', 'thresholds', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listThresholds({ site_id: selectedSiteId ?? undefined }),
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const { lastMessageAt, latencyMs, status } = useWebSocket<MQTTMeasurementPayload>(selectedDeviceId, {
    enabled: Boolean(selectedDeviceId),
    onMessage: (payload) => {
      const timestamp = payload.timestamp ?? new Date().toISOString();
      const nextEntries: Record<number, MeasurementRead> = {};

      const co2Sensor = sensorByType.get('co2') ?? sensorByType.get('CO2');
      const tempSensor = sensorByType.get('temperature');
      const humiditySensor = sensorByType.get('humidity');

      if (co2Sensor && typeof payload.co2 === 'number') {
        nextEntries[co2Sensor.id] = {
          id: Date.now(),
          sensor_id: co2Sensor.id,
          value: payload.co2,
          measured_at: timestamp,
          is_anomaly: false,
          anomaly_score: null,
        };
      }

      if (tempSensor && typeof payload.temperature === 'number') {
        nextEntries[tempSensor.id] = {
          id: Date.now() + 1,
          sensor_id: tempSensor.id,
          value: payload.temperature,
          measured_at: timestamp,
          is_anomaly: false,
          anomaly_score: null,
        };
      }

      if (humiditySensor && typeof payload.humidity === 'number') {
        nextEntries[humiditySensor.id] = {
          id: Date.now() + 2,
          sensor_id: humiditySensor.id,
          value: payload.humidity,
          measured_at: timestamp,
          is_anomaly: false,
          anomaly_score: null,
        };
      }

      setLiveMeasurements((current) => ({ ...current, ...nextEntries }));
    },
  });

  const latestBySensorId = useMemo(() => {
    const base = Object.fromEntries((latestMeasurementsQuery.data ?? []).map((measurement) => [measurement.sensor_id, measurement]));
    return { ...base, ...liveMeasurements } as Record<number, MeasurementRead>;
  }, [latestMeasurementsQuery.data, liveMeasurements]);

  const secondsSinceLastMessage = lastMessageAt ? Math.floor((now - new Date(lastMessageAt).getTime()) / 1000) : null;
  const countdown = secondsSinceLastMessage === null ? 30 : Math.max(0, 30 - secondsSinceLastMessage);
  const countdownAngle = (countdown / 30) * 360;

  if (devicesQuery.isLoading || sensorsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-72 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!selectedSiteId || !selectedSite) {
    return <EmptyState title="No site selected" description="Choose a site before opening the live telemetry feed." />;
  }

  if (!devices.length) {
    return <EmptyState title="No devices online" description="Add a device to the selected site to start streaming live sensor data." />;
  }

  if (!selectedDeviceId) {
    return <EmptyState title="Choose a device" description="Select an IoT device to inspect the live measurements grid." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Telemetry Feed"
        description={`Real-time stream for ${selectedSite.name}. New packets are pushed through WebSocket as soon as the backend receives them.`}
        action={
          <div className="flex items-center gap-4 rounded-2xl border border-border bg-card px-4 py-3">
            <div
              className="relative h-12 w-12 rounded-full"
              style={{ background: `conic-gradient(#16a34a ${countdownAngle}deg, rgba(255,255,255,0.06) 0deg)` }}
            >
              <div className="absolute inset-[4px] flex items-center justify-center rounded-full bg-page font-data text-sm text-text-primary">
                {countdown}s
              </div>
            </div>
            <div>
              <p className="label-muted">Auto-refresh cadence</p>
              <p className="mt-1 text-sm text-text-secondary">ESP32 publishes every 30 seconds</p>
            </div>
          </div>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {devices.map((device) => (
              <button
                key={device.id}
                type="button"
                onClick={() => setSelectedDeviceId(device.id)}
                className={cn(
                  'rounded-full border px-4 py-2 text-sm transition-all duration-150',
                  selectedDeviceId === device.id
                    ? 'border-primary/30 bg-primary/12 text-text-primary'
                    : 'border-border bg-page text-text-secondary hover:border-border-hover hover:text-text-primary',
                )}
              >
                {device.device_name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-page px-3 py-2 text-xs text-text-secondary">
            <TimerReset className="h-3.5 w-3.5" />
            <span>Device status updates in real time</span>
          </div>
        </div>
      </Card>

      {sensors.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {sensors.map((sensor) => {
            const measurement = latestBySensorId[sensor.id] ?? null;
            const threshold = (thresholdsQuery.data ?? []).find((entry) => entry.sensor_type === sensor.sensor_type);
            const statusMeta = getSensorStatus(sensor, measurement?.value, threshold?.min_value, threshold?.max_value);
            const sparkline = (measurementHistoryQuery.data?.[sensor.id] ?? []).slice(-10).map((entry) => ({
              label: entry.measured_at,
              value: entry.value,
            }));

            return (
              <Card key={sensor.id} interactive>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Badge tone={statusMeta.tone}>{SENSOR_LABELS[sensor.sensor_type]}</Badge>
                    <p className="mt-3 text-sm text-text-secondary">Device sensor #{sensor.id}</p>
                  </div>
                  <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                </div>
                <div className="mt-6">
                  <div className="flex items-end gap-2">
                    <p className="font-data text-5xl font-bold text-text-primary">
                      {measurement ? formatNumber(measurement.value, sensor.sensor_type === 'CO2' || sensor.sensor_type === 'co2' ? 0 : 1) : '--'}
                    </p>
                    <span className="pb-2 font-data text-sm text-text-muted">{sensor.unit}</span>
                  </div>
                  <p className="mt-2 text-sm text-text-secondary">{formatSensorValue(sensor.sensor_type, measurement?.value, sensor.unit)}</p>
                </div>
                <div className="mt-5">
                  <GaugeBar
                    value={measurement?.value}
                    min={sensor.min_range}
                    max={sensor.max_range}
                    safeMin={threshold?.min_value}
                    safeMax={threshold?.max_value}
                  />
                </div>
                <div className="mt-5 grid gap-4 md:grid-cols-[1fr_120px] md:items-end">
                  <div>
                    <p className="text-xs text-text-muted">Last updated</p>
                    <p className="mt-1 text-sm text-text-secondary">{measurement ? formatTimeAgo(measurement.measured_at) : 'Waiting for first packet'}</p>
                  </div>
                  <div className="h-14">
                    <SparkLine
                      data={sparkline}
                      color={statusMeta.tone === 'critical' ? '#ef4444' : statusMeta.tone === 'warning' ? '#f97316' : '#4ade80'}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No sensors on this device" description="Attach CO2, temperature, or humidity sensors to visualize live cards here." />
      )}

      <Card>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <span className={cn('status-dot', status === 'connected' ? 'status-dot-live' : 'status-dot-idle')} />
            <div>
              <p className="text-sm font-medium text-text-primary">{status === 'connected' ? 'Connected' : 'Disconnected'}</p>
              <p className="text-xs text-text-secondary">WebSocket telemetry channel</p>
            </div>
          </div>
          <div className="grid gap-3 text-sm text-text-secondary md:grid-cols-3 md:gap-8">
            <div className="flex items-center gap-2">
              <RefreshCcw className="h-4 w-4" />
              <span>Latency {latencyMs !== null ? `${latencyMs}ms` : '--'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4" />
              <span>Last packet {lastMessageAt ? formatTimeAgo(lastMessageAt) : '--'}</span>
            </div>
            <div>
              <span className="font-data text-text-primary">Device #{selectedDeviceId}</span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
