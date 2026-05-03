import type { AlertSeverity, AlertStatus, DeviceStatus, SensorType, UserRole } from '../types';

export const SENSOR_UNITS: Record<SensorType, string> = {
  CO2: 'ppm',
  co2: 'ppm',
  temperature: 'C',
  humidity: '%',
};

export const SENSOR_LABELS: Record<SensorType, string> = {
  CO2: 'CO2',
  co2: 'CO2',
  temperature: 'Temperature',
  humidity: 'Humidity',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  env_manager: 'Environmental Manager',
  technician: 'Technician',
  site_manager: 'Site Manager',
  analyst: 'Analyst',
};

export const SEVERITY_COLORS: Record<
  AlertSeverity,
  { badge: string; text: string; border: string; row: string; dot: string }
> = {
  critical: {
    badge: 'bg-critical/15',
    text: 'text-critical',
    border: 'border-critical/50',
    row: 'bg-critical/5',
    dot: 'bg-critical',
  },
  warning: {
    badge: 'bg-warning/15',
    text: 'text-warning',
    border: 'border-warning/50',
    row: 'bg-warning/5',
    dot: 'bg-warning',
  },
  info: {
    badge: 'bg-info/15',
    text: 'text-info',
    border: 'border-info/50',
    row: 'bg-info/5',
    dot: 'bg-info',
  },
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  active: 'Active',
  acknowledged: 'Acknowledged',
  resolved: 'Resolved',
};

export const DEVICE_STATUS_LABELS: Record<DeviceStatus, string> = {
  online: 'Online',
  offline: 'Offline',
  maintenance: 'Maintenance',
};

export const DEVICE_STATUS_COLORS: Record<DeviceStatus, string> = {
  online: 'text-success',
  offline: 'text-text-secondary',
  maintenance: 'text-warning',
};

export const REPORT_TYPE_OPTIONS = ['csv', 'pdf'] as const;
export const REPORT_TYPE_LABELS: Record<(typeof REPORT_TYPE_OPTIONS)[number], string> = {
  csv: 'CSV',
  pdf: 'PDF',
};

export const HORIZON_OPTIONS = [6, 12, 24] as const;
export const DASHBOARD_TIME_RANGES = ['1h', '6h', '24h', '7d'] as const;
