import { apiClient, compactParams } from './axios';

import type {
  AlertRead,
  AlertSeverity,
  AlertStatus,
  AlertThresholdCreate,
  AlertThresholdRead,
  AlertThresholdUpdate,
} from '../types';

export interface AlertListParams {
  status?: AlertStatus;
  severity?: AlertSeverity;
  site_id?: number;
}

export interface ThresholdListParams {
  site_id?: number;
}

export async function listAlerts(params: AlertListParams = {}): Promise<AlertRead[]> {
  const { data } = await apiClient.get<AlertRead[]>('/alerts', {
    params: compactParams(params),
  });
  return data;
}

export async function resolveAlert(alert_id: number): Promise<AlertRead> {
  const { data } = await apiClient.patch<AlertRead>(`/alerts/${alert_id}/resolve`);
  return data;
}

export async function acknowledgeAlert(alert_id: number): Promise<AlertRead> {
  const { data } = await apiClient.patch<AlertRead>(`/alerts/${alert_id}/acknowledge`);
  return data;
}

export async function listThresholds(params: ThresholdListParams = {}): Promise<AlertThresholdRead[]> {
  const { data } = await apiClient.get<AlertThresholdRead[]>('/thresholds', {
    params: compactParams(params),
  });
  return data;
}

export async function createThreshold(payload: AlertThresholdCreate): Promise<AlertThresholdRead> {
  const { data } = await apiClient.post<AlertThresholdRead>('/thresholds', payload);
  return data;
}

export async function updateThreshold(
  threshold_id: number,
  payload: AlertThresholdUpdate,
): Promise<AlertThresholdRead> {
  const { data } = await apiClient.patch<AlertThresholdRead>(`/thresholds/${threshold_id}`, payload);
  return data;
}

export async function deleteThreshold(threshold_id: number): Promise<void> {
  await apiClient.delete(`/thresholds/${threshold_id}`);
}
