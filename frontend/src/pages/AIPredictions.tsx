import { useEffect, useMemo, useState } from 'react';

import { useMutation, useQuery } from '@tanstack/react-query';
import { BrainCircuit, Sparkles, TriangleAlert } from 'lucide-react';

import { listDevices } from '../api/devices';
import { listMeasurements } from '../api/measurements';
import { listPredictions, triggerPredictions } from '../api/predictions';
import { listSensors } from '../api/sensors';
import { PredictionChart } from '../components/charts/PredictionChart';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useSiteContext } from '../hooks/useSiteContext';
import type { MeasurementRead, PredictionRead, SensorRead } from '../types';
import { HORIZON_OPTIONS } from '../utils/constants';
import { formatDate, formatPPM, formatRatioAsPercent } from '../utils/formatters';

function flatten<T>(items: T[][]): T[] {
  return items.flat();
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

function computeMetrics(predictions: PredictionRead[], measurements: MeasurementRead[]) {
  const actualByHour = buildHourlyAverages(measurements);

  const errors = predictions
    .map((prediction) => {
      const actual = actualByHour.get(new Date(prediction.predicted_at).toISOString().slice(0, 13));
      return actual !== undefined ? actual - prediction.predicted_value : null;
    })
    .filter((value): value is number => value !== null);

  const mae = errors.length ? errors.reduce((sum, value) => sum + Math.abs(value), 0) / errors.length : null;
  const rmse = errors.length ? Math.sqrt(errors.reduce((sum, value) => sum + value ** 2, 0) / errors.length) : null;
  const avgConfidence = predictions.length
    ? predictions.reduce((sum, prediction) => sum + prediction.confidence_score, 0) / predictions.length
    : null;

  return { mae, rmse, avgConfidence };
}

function buildRecommendation(predictions: PredictionRead[]) {
  if (!predictions.length) {
    return {
      title: 'NORMAL',
      description: 'Trigger a forecast to generate the next 24-hour outlook for this CO2 sensor.',
      tone: 'info' as const,
    };
  }

  const maxForecast = Math.max(...predictions.map((prediction) => prediction.predicted_value));

  if (maxForecast >= 1500) {
    return {
      title: 'EMERGENCY',
      description: 'Projected CO2 concentration breaches a critical band. Ventilation or occupancy response is recommended immediately.',
      tone: 'critical' as const,
    };
  }

  if (maxForecast >= 1000) {
    return {
      title: 'WARNING',
      description: 'Forecast indicates a sustained threshold breach. Plan mitigation before the next occupancy peak.',
      tone: 'warning' as const,
    };
  }

  if (maxForecast >= 800) {
    return {
      title: 'PREVENTIVE',
      description: 'CO2 is trending upward. A preventive ventilation adjustment should keep the environment in the safe range.',
      tone: 'info' as const,
    };
  }

  return {
    title: 'NORMAL',
    description: 'Forecast remains within a stable operating envelope for the selected horizon.',
    tone: 'success' as const,
  };
}

export function AIPredictions() {
  const { selectedSite, selectedSiteId } = useSiteContext();
  const { pushToast } = useToast();
  const [selectedSensorId, setSelectedSensorId] = useState<number | null>(null);
  const [selectedHorizon, setSelectedHorizon] = useState<(typeof HORIZON_OPTIONS)[number]>(24);

  const devicesQuery = useQuery({
    queryKey: ['predictions', 'devices', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listDevices({ site_id: selectedSiteId ?? undefined }),
  });

  const devices = devicesQuery.data ?? [];

  const sensorsQuery = useQuery({
    queryKey: ['predictions', 'sensors', devices.map((device) => device.id)],
    enabled: devices.length > 0,
    queryFn: async () => flatten(await Promise.all(devices.map((device) => listSensors({ device_id: device.id })))),
  });

  const co2Sensors = useMemo(
    () => (sensorsQuery.data ?? []).filter((sensor): sensor is SensorRead => sensor.sensor_type === 'co2' || sensor.sensor_type === 'CO2'),
    [sensorsQuery.data],
  );

  useEffect(() => {
    if (!co2Sensors.length) {
      setSelectedSensorId(null);
      return;
    }

    if (!selectedSensorId || !co2Sensors.some((sensor) => sensor.id === selectedSensorId)) {
      setSelectedSensorId(co2Sensors[0].id);
    }
  }, [co2Sensors, selectedSensorId]);

  const measurementsQuery = useQuery({
    queryKey: ['predictions', 'measurements', selectedSensorId],
    enabled: Boolean(selectedSensorId),
    queryFn: () =>
      listMeasurements({
        sensor_id: selectedSensorId ?? undefined,
        from: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        limit: 400,
      }),
  });

  const predictionsQuery = useQuery({
    queryKey: ['predictions', 'forecast', selectedSensorId, selectedHorizon],
    enabled: Boolean(selectedSensorId),
    queryFn: () => listPredictions({ sensor_id: selectedSensorId ?? undefined, horizon: selectedHorizon }),
  });

  const triggerMutation = useMutation({
    mutationFn: () => triggerPredictions({ sensor_id: selectedSensorId ?? undefined, horizon: selectedHorizon }),
    onSuccess: (response) => {
      predictionsQuery.refetch();
      pushToast({
        title: 'Forecast refreshed',
        description: `${response.predictions_saved} prediction rows saved by the backend.`,
        tone: 'success',
      });
    },
    onError: (error) => {
      pushToast({
        title: 'Unable to retrain model',
        description: error instanceof Error ? error.message : 'The backend rejected the trigger request.',
        tone: 'critical',
      });
    },
  });

  const predictions = predictionsQuery.data ?? [];
  const measurements = measurementsQuery.data ?? [];
  const metrics = computeMetrics(predictions, measurements);
  const recommendation = buildRecommendation(predictions);
  const latestPrediction = predictions.length ? predictions[predictions.length - 1] : null;

  if (devicesQuery.isLoading || sensorsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-[380px] w-full" />
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!selectedSiteId || !selectedSite) {
    return <EmptyState title="No site selected" description="Choose a site to inspect the CO2 forecasting models." />;
  }

  if (!co2Sensors.length) {
    return <EmptyState title="No CO2 sensor available" description="Forecasting requires at least one active CO2 sensor on the selected site." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="24-Hour CO2 Forecast"
        description={`Hourly CO2 forecasts for ${selectedSite.name}. The backend averages raw sensor packets into 1-hour buckets before running prediction.`}
        meta={
          <>
            <Badge tone="success">{latestPrediction?.model_type ?? 'Prophet model'}</Badge>
            {latestPrediction ? <Badge tone="info">Latest point {formatDate(latestPrediction.predicted_at, 'dd MMM, HH:mm')}</Badge> : null}
          </>
        }
        action={
          <Button loading={triggerMutation.isPending} onClick={() => triggerMutation.mutate()} leadingIcon={<BrainCircuit className="h-4 w-4" />}>
            Refresh forecast
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label-muted">CO2 Sensor</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {co2Sensors.map((sensor) => (
                <button
                  key={sensor.id}
                  type="button"
                  onClick={() => setSelectedSensorId(sensor.id)}
                  className={selectedSensorId === sensor.id ? 'rounded-full bg-primary px-4 py-2 text-sm font-medium text-white' : 'rounded-full border border-border bg-page px-4 py-2 text-sm text-text-secondary hover:border-border-hover hover:text-text-primary'}
                >
                  Sensor #{sensor.id}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-page p-1">
            {HORIZON_OPTIONS.map((horizon) => (
              <button
                key={horizon}
                type="button"
                onClick={() => setSelectedHorizon(horizon)}
                className={selectedHorizon === horizon ? 'rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white' : 'rounded-full px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-card-hover hover:text-text-primary'}
              >
                {horizon}h
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        {predictionsQuery.isLoading || measurementsQuery.isLoading ? (
          <Skeleton className="h-[360px] w-full" />
        ) : predictions.length ? (
          <PredictionChart measurements={measurements} predictions={predictions} />
        ) : (
          <EmptyState title="No forecast generated" description="Trigger a forecast run to populate the prediction chart." />
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <p className="label-muted">MAE</p>
          <p className="mt-3 font-data text-3xl font-semibold text-text-primary">{metrics.mae !== null ? formatPPM(metrics.mae) : '--'}</p>
          <p className="mt-2 text-sm text-text-secondary">Calculated against hourly averages of real CO2 measurements.</p>
        </Card>
        <Card>
          <p className="label-muted">RMSE</p>
          <p className="mt-3 font-data text-3xl font-semibold text-text-primary">{metrics.rmse !== null ? formatPPM(metrics.rmse) : '--'}</p>
          <p className="mt-2 text-sm text-text-secondary">Higher values indicate larger prediction variance against real observations.</p>
        </Card>
        <Card>
          <p className="label-muted">Avg Confidence</p>
          <p className="mt-3 font-data text-3xl font-semibold text-text-primary">{metrics.avgConfidence !== null ? formatRatioAsPercent(metrics.avgConfidence, 0) : '--'}</p>
          <p className="mt-2 text-sm text-text-secondary">Average interval width relative to forecasted CO2 values.</p>
        </Card>
      </div>

      <Card className={recommendation.tone === 'critical' ? 'border-l-2 border-l-critical' : recommendation.tone === 'warning' ? 'border-l-2 border-l-warning' : recommendation.tone === 'info' ? 'border-l-2 border-l-info' : 'border-l-2 border-l-success'}>
        <div className="flex items-start gap-4">
          {recommendation.tone === 'critical' ? <TriangleAlert className="mt-1 h-5 w-5 text-critical" /> : <Sparkles className="mt-1 h-5 w-5 text-highlight" />}
          <div>
            <p className="label-muted">AI recommendation</p>
            <h3 className="mt-2 text-lg font-semibold text-text-primary">{recommendation.title}</h3>
            <p className="mt-2 text-sm text-text-secondary">{recommendation.description}</p>
            {latestPrediction ? (
              <p className="mt-3 font-data text-sm text-text-muted">Peak forecast: {formatPPM(Math.max(...predictions.map((prediction) => prediction.predicted_value)))} ppm</p>
            ) : null}
          </div>
        </div>
      </Card>
    </div>
  );
}
