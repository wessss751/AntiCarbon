import { apiClient, compactParams } from './axios';

import type { DeviceCreate, DeviceRead, DeviceStatusRead, DeviceUpdate } from '../types';

export interface DeviceListParams {
  site_id?: number;
}

export async function listDevices(params: DeviceListParams = {}): Promise<DeviceRead[]> {
  const { data } = await apiClient.get<DeviceRead[]>('/devices', {
    params: compactParams(params),
  });
  return data;
}

export async function createDevice(payload: DeviceCreate): Promise<DeviceRead> {
  const { data } = await apiClient.post<DeviceRead>('/devices', payload);
  return data;
}

export async function updateDevice(device_id: number, payload: DeviceUpdate): Promise<DeviceRead> {
  const { data } = await apiClient.patch<DeviceRead>(`/devices/${device_id}`, payload);
  return data;
}

export async function getDeviceStatus(device_id: number): Promise<DeviceStatusRead> {
  const { data } = await apiClient.get<DeviceStatusRead>(`/devices/${device_id}/status`);
  return data;
}
