import { useMemo } from 'react';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { DASHBOARD_TIME_RANGES } from '../../utils/constants';
import { cn } from '../../utils/cn';
import { formatClock, formatDate, formatPPM } from '../../utils/formatters';

interface CO2MeasurementPoint {
  measured_at: string;
  value: number;
  is_anomaly?: boolean;
}

interface CO2ChartProps {
  data: CO2MeasurementPoint[];
  selectedRange: (typeof DASHBOARD_TIME_RANGES)[number];
  onRangeChange: (range: (typeof DASHBOARD_TIME_RANGES)[number]) => void;
}

export function CO2Chart({ data, onRangeChange, selectedRange }: CO2ChartProps) {
  const chartData = useMemo(
    () =>
      data.map((item) => ({
        ...item,
        ts: new Date(item.measured_at).getTime(),
        anomalyValue: item.is_anomaly ? item.value : null,
      })),
    [data],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-muted">CO2 History</p>
          <h3 className="mt-1 text-lg font-semibold text-text-primary">Last emission movement</h3>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-border bg-page p-1">
          {DASHBOARD_TIME_RANGES.map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => onRangeChange(range)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150',
                selectedRange === range
                  ? 'bg-primary text-white'
                  : 'text-text-secondary hover:bg-card-hover hover:text-text-primary',
              )}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 0, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="co2Fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#22c55e" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
            <ReferenceArea y1={400} y2={1000} fill="rgba(34,197,94,0.04)" ifOverflow="visible" />
            <XAxis
              dataKey="ts"
              type="number"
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

                const point = payload[0]?.payload as { measured_at: string; value: number; is_anomaly?: boolean };
                return (
                  <div className="rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-[0_1px_3px_rgba(0,0,0,0.35)]">
                    <p className="font-data text-lg font-semibold text-text-primary">{formatPPM(point.value)} ppm</p>
                    <p className="mt-1 text-xs text-text-secondary">{formatDate(point.measured_at, 'dd MMM yyyy, HH:mm')}</p>
                    {point.is_anomaly ? <p className="mt-2 text-xs text-critical">Anomaly detected</p> : null}
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke="#4ade80"
              strokeWidth={2}
              fill="url(#co2Fill)"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="anomalyValue"
              stroke="#ef4444"
              fill="transparent"
              isAnimationActive={false}
              dot={{ r: 4, fill: '#ef4444', stroke: '#0a0a0a', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
