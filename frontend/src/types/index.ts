export type ApiDate = string;
export type ApiDateTime = string;

export type UserRole = 'admin' | 'env_manager' | 'technician' | 'site_manager' | 'analyst';
export type SensorType = 'CO2' | 'co2' | 'temperature' | 'humidity';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'active' | 'resolved' | 'acknowledged';
export type DeviceStatus = 'online' | 'offline' | 'maintenance';
export type NotificationChannel = 'email' | 'sms' | 'push';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refresh_token: string;
}

export interface LogoutRequest {
  refresh_token?: string | null;
}

export interface Token {
  access_token: string;
  refresh_token: string | null;
  token_type: string;
}

export interface TokenData {
  user_id: number;
  token_type: string;
  expires_at: ApiDateTime | null;
}

export interface LogoutResponse {
  message: string;
}

export interface UserCreate {
  full_name: string;
  email: string;
  role: UserRole;
  password: string;
  is_active?: boolean;
}

export interface UserRead {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: ApiDateTime;
  is_active: boolean;
}

export interface UserUpdate {
  full_name?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  is_active?: boolean;
}

export interface SiteCreate {
  user_id?: number | null;
  name: string;
  address: string;
}

export interface SiteRead {
  id: number;
  user_id: number;
  name: string;
  address: string;
  created_at: ApiDateTime;
}

export interface SiteUpdate {
  user_id?: number | null;
  name?: string;
  address?: string;
}

export interface DeviceCreate {
  site_id: number;
  device_name: string;
  mac_address: string;
}

export interface DeviceRead {
  id: number;
  site_id: number;
  device_name: string;
  mac_address: string;
  status: DeviceStatus;
  last_seen: ApiDateTime | null;
}

export interface DeviceUpdate {
  site_id?: number;
  device_name?: string;
  mac_address?: string;
  status?: DeviceStatus;
}

export interface DeviceStatusRead {
  status: DeviceStatus;
  last_seen: ApiDateTime | null;
}

export interface SensorCreate {
  device_id: number;
  sensor_type: SensorType;
  unit: string;
  min_range: number;
  max_range: number;
  is_active?: boolean;
}

export interface SensorRead {
  id: number;
  device_id: number;
  sensor_type: SensorType;
  unit: string;
  min_range: number;
  max_range: number;
  is_active: boolean;
}

export interface SensorUpdate {
  device_id?: number;
  sensor_type?: SensorType;
  unit?: string;
  min_range?: number;
  max_range?: number;
  is_active?: boolean;
}

export interface MeasurementCreate {
  sensor_id: number;
  value: number;
  measured_at?: ApiDateTime | null;
}

export interface MeasurementRead {
  id: number;
  sensor_id: number;
  value: number;
  measured_at: ApiDateTime;
  is_anomaly: boolean;
  anomaly_score: number | null;
}

export interface MQTTMeasurementPayload {
  co2: number;
  temperature: number;
  humidity: number;
  mac: string;
  timestamp?: ApiDateTime | null;
}

export interface AlertThresholdCreate {
  site_id: number;
  sensor_type: SensorType;
  min_value?: number | null;
  max_value?: number | null;
  severity: AlertSeverity;
  is_active?: boolean;
}

export interface AlertThresholdRead {
  id: number;
  site_id: number;
  sensor_type: SensorType;
  min_value: number | null;
  max_value: number | null;
  severity: AlertSeverity;
  is_active: boolean;
}

export interface AlertThresholdUpdate {
  site_id?: number;
  sensor_type?: SensorType;
  min_value?: number | null;
  max_value?: number | null;
  severity?: AlertSeverity;
  is_active?: boolean;
}

export interface AlertRead {
  id: number;
  threshold_id: number;
  measurement_id: number;
  triggered_at: ApiDateTime;
  severity: AlertSeverity;
  status: AlertStatus;
  resolved_at: ApiDateTime | null;
}

export interface AlertUpdate {
  status: AlertStatus;
  resolved_at?: ApiDateTime | null;
}

export interface NotificationRead {
  id: number;
  alert_id: number;
  user_id: number;
  channel: NotificationChannel;
  sent_at: ApiDateTime;
  status: string;
}

export interface PredictionRead {
  id: number;
  sensor_id: number;
  model_type: string;
  predicted_value: number;
  predicted_at: ApiDateTime;
  horizon_hours: number;
  confidence_score: number;
}

export interface PredictionTriggerResponse {
  message: string;
  predictions_saved: number;
}

export interface ReportCreate {
  site_id: number;
  report_type: string;
  period_start: ApiDate;
  period_end: ApiDate;
}

export interface ReportRead {
  id: number;
  user_id: number;
  site_id: number;
  report_type: string;
  period_start: ApiDate;
  period_end: ApiDate;
  file_path: string | null;
  created_at: ApiDateTime;
}
