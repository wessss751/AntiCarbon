import { useMemo } from 'react';

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { MeasurementRead, PredictionRead } from '../../types';
import { formatClock, formatDate, formatPPM, formatRatioAsPercent } from '../../utils/formatters';

interface PredictionChartProps {
  measurements: MeasurementRead[];
  predictions: PredictionRead[];
}

export function PredictionChart({ measurements, predictions }: PredictionChartProps) {
  const chartData = useMemo(() => {
    const rows = new Map<number, {
      ts: number;
      actual?: number;
      predicted?: number;
      lower?: number;
      upper?: number;
      confidence_score?: number;
      is_anomaly?: boolean;
    }>();

    measurements.forEach((measurement) => {
      const ts = new Date(measurement.measured_at).getTime();
      rows.set(ts, {
        ...rows.get(ts),
        ts,
        actual: measurement.value,
        is_anomaly: measurement.is_anomaly,
      });
    });

    predictions.forEach((prediction) => {
      const ts = new Date(prediction.predicted_at).getTime();
      const band = prediction.predicted_value * (prediction.confidence_score || 0);
      rows.set(ts, {
        ...rows.get(ts),
        ts,
        predicted: prediction.predicted_value,
        lower: Math.max(prediction.predicted_value - band / 2, 0),
        upper: prediction.predicted_value + band / 2,
        confidence_score: prediction.confidence_score,
      });
    });

    return Array.from(rows.values()).sort((left, right) => left.ts - right.ts);
  }, [measurements, predictions]);

  return (
    <div className="h-[360px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 12, right: 0, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
          <XAxis
            dataKey="ts"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(value) => formatClock(new Date(value))}
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="rgba(255,255,255,0.06)"
          />
          <YAxis
            tickFormatter={(value) => formatPPM(Number(value))}
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="rgba(255,255,255,0.06)"
            width={64}
          />
          <Tooltip
            contentStyle={{ display: 'none' }}
            cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const point = payload[0]?.payload as {
                ts: number;
                actual?: number;
                predicted?: number;
                confidence_score?: number;
                is_anomaly?: boolean;
              };

              return (
                <div className="rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-[0_1px_3px_rgba(0,0,0,0.35)]">
                  <p className="text-xs uppercase tracking-[0.18em] text-text-muted">{formatDate(new Date(point.ts), 'dd MMM yyyy, HH:mm')}</p>
                  {point.actual !== undefined ? (
                    <p className="mt-2 font-data text-base font-semibold text-highlight">Actual: {formatPPM(point.actual)} ppm</p>
                  ) : null}
                  {point.predicted !== undefined ? (
                    <p className="mt-1 font-data text-base font-semibold text-text-primary">Predicted: {formatPPM(point.predicted)} ppm</p>
                  ) : null}
                  {point.confidence_score !== undefined ? (
                    <p className="mt-1 text-xs text-text-secondary">Confidence band: {formatRatioAsPercent(point.confidence_score, 0)}</p>
                  ) : null}
                  {point.is_anomaly ? <p className="mt-1 text-xs text-critical">Historical anomaly</p> : null}
                </div>
              );
            }}
          />
          <ReferenceLine x={Date.now()} stroke="rgba(255,255,255,0.2)" strokeDasharray="4 4" label={{ value: 'NOW', fill: '#9ca3af', position: 'insideTopRight' }} />
          <Area type="monotone" dataKey="upper" stroke="transparent" fill="rgba(34,197,94,0.12)" isAnimationActive={false} />
          <Area type="monotone" dataKey="lower" stroke="transparent" fill="rgba(10,10,10,1)" isAnimationActive={false} />
          <Line type="monotone" dataKey="actual" stroke="#4ade80" strokeWidth={2.4} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="predicted" stroke="#f9fafb" strokeWidth={1.5} strokeDasharray="6 5" dot={false} isAnimationActive={false} />
          <Line
            type="monotone"
            dataKey="actual"
            stroke="transparent"
            dot={({ cx, cy, payload }) =>
              payload.is_anomaly ? <circle cx={cx} cy={cy} r={4} fill="#ef4444" stroke="#0a0a0a" strokeWidth={2} /> : <g />
            }
            activeDot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
