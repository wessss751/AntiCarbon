import { apiClient, compactParams } from './axios';

import type { SensorCreate, SensorRead, SensorUpdate } from '../types';

export interface SensorListParams {
  device_id?: number;
}

export async function listSensors(params: SensorListParams = {}): Promise<SensorRead[]> {
  const { data } = await apiClient.get<SensorRead[]>('/sensors', {
    params: compactParams(params),
  });
  return data;
}

export async function createSensor(payload: SensorCreate): Promise<SensorRead> {
  const { data } = await apiClient.post<SensorRead>('/sensors', payload);
  return data;
}

export async function updateSensor(sensor_id: number, payload: SensorUpdate): Promise<SensorRead> {
  const { data } = await apiClient.patch<SensorRead>(`/sensors/${sensor_id}`, payload);
  return data;
}
