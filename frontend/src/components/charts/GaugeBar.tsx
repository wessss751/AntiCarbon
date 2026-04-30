import { cn } from '../../utils/cn';
import { formatNumber } from '../../utils/formatters';

interface GaugeBarProps {
  value: number | null | undefined;
  min: number;
  max: number;
  safeMin?: number | null;
  safeMax?: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function GaugeBar({ max, min, safeMax, safeMin, value }: GaugeBarProps) {
  const hasValue = value !== null && value !== undefined && Number.isFinite(value);
  const normalizedValue = hasValue ? clamp(((value - min) / Math.max(max - min, 1)) * 100, 0, 100) : 0;

  const safeStart = safeMin !== null && safeMin !== undefined ? clamp(((safeMin - min) / Math.max(max - min, 1)) * 100, 0, 100) : 10;
  const safeEnd = safeMax !== null && safeMax !== undefined ? clamp(((safeMax - min) / Math.max(max - min, 1)) * 100, 0, 100) : 90;

  const tone = !hasValue
    ? 'bg-text-muted'
    : value! < (safeMin ?? min) || value! > (safeMax ?? max)
      ? 'bg-critical'
      : value! < min + (max - min) * 0.2 || value! > min + (max - min) * 0.8
        ? 'bg-warning'
        : 'bg-highlight';

  return (
    <div className="space-y-2">
      <div className="relative h-2 overflow-hidden rounded-full bg-page">
        <div
          className="absolute inset-y-0 rounded-full bg-success/10"
          style={{ left: `${safeStart}%`, width: `${Math.max(safeEnd - safeStart, 8)}%` }}
        />
        <div className={cn('absolute inset-y-0 rounded-full transition-all duration-300', tone)} style={{ width: `${normalizedValue}%` }} />
      </div>
      <div className="flex items-center justify-between font-data text-xs text-text-muted">
        <span>{formatNumber(min, 0)}</span>
        <span>{hasValue ? formatNumber(value ?? null, 1) : '--'}</span>
        <span>{formatNumber(max, 0)}</span>
      </div>
    </div>
  );
}
