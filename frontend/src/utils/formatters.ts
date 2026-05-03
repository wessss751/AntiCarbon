import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns';
import { enUS, fr } from 'date-fns/locale';

import type { ApiDate, ApiDateTime, SensorType } from '../types';
import { SENSOR_UNITS } from './constants';

function toDate(value?: ApiDate | ApiDateTime | Date | null): Date | null {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return isValid(value) ? value : null;
  }

  const normalizedValue = /\dT\d/.test(value) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(value) ? `${value}Z` : value;
  const parsed = parseISO(normalizedValue);
  return isValid(parsed) ? parsed : null;
}

function getLocaleTag(): string {
  if (typeof document === 'undefined') {
    return 'en-US';
  }

  return document.documentElement.lang === 'fr' ? 'fr-FR' : 'en-US';
}

function getDateFnsLocale() {
  if (typeof document === 'undefined') {
    return enUS;
  }

  return document.documentElement.lang === 'fr' ? fr : enUS;
}

export function getInitials(value?: string | null): string {
  if (!value) {
    return '--';
  }

  const parts = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || '--';
}

export function formatPPM(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--';
  }

  return new Intl.NumberFormat(getLocaleTag(), {
    maximumFractionDigits: value >= 1000 ? 0 : 1,
    minimumFractionDigits: value < 1000 && value % 1 !== 0 ? 1 : 0,
  }).format(value);
}

export function formatNumber(value?: number | null, fractionDigits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--';
  }

  return new Intl.NumberFormat(getLocaleTag(), {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: value % 1 === 0 ? 0 : Math.min(fractionDigits, 1),
  }).format(value);
}

export function formatTemp(value?: number | null): string {
  return formatNumber(value, 1);
}

export function formatHumidity(value?: number | null): string {
  return formatNumber(value, 1);
}

export function formatSensorValue(
  sensorType: SensorType,
  value?: number | null,
  unit?: string | null,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--';
  }

  const resolvedUnit = unit ?? SENSOR_UNITS[sensorType];

  if (sensorType === 'CO2' || sensorType === 'co2') {
    return `${formatPPM(value)} ${resolvedUnit}`.trim();
  }

  return `${formatTemp(value)} ${resolvedUnit}`.trim();
}

export function formatTimeAgo(value?: ApiDateTime | Date | null): string {
  const date = toDate(value);
  if (!date) {
    return '--';
  }

  const distance = formatDistanceToNowStrict(date, { addSuffix: false, locale: getDateFnsLocale() });
  return typeof document !== 'undefined' && document.documentElement.lang === 'fr'
    ? `il y a ${distance}`
    : `${distance} ago`;
}

export function formatDate(
  value?: ApiDate | ApiDateTime | Date | null,
  pattern = 'dd MMM yyyy, HH:mm',
): string {
  const date = toDate(value);
  if (!date) {
    return '--';
  }

  return format(date, pattern, { locale: getDateFnsLocale() });
}

export function formatShortDate(value?: ApiDate | ApiDateTime | Date | null): string {
  return formatDate(value, 'dd MMM yyyy');
}

export function formatClock(value?: ApiDateTime | Date | null): string {
  return formatDate(value, 'HH:mm');
}

export function formatPercent(value?: number | null, fractionDigits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--';
  }

  return `${new Intl.NumberFormat(getLocaleTag(), {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value)}%`;
}

export function formatRatioAsPercent(value?: number | null, fractionDigits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--';
  }

  return formatPercent(value * 100, fractionDigits);
}
