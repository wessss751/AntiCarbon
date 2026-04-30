import { apiClient, compactParams } from './axios';

import type { MeasurementCreate, MeasurementRead } from '../types';

export interface MeasurementListParams {
  sensor_id?: number;
  from?: string | Date;
  to?: string | Date;
  limit?: number;
}

export interface MeasurementExportParams {
  sensor_id: number;
  format?: 'csv';
}

function serializeDate(value?: string | Date): string | undefined {
  if (!value) {
    return undefined;
  }

  return value instanceof Date ? value.toISOString() : value;
}

export async function createMeasurement(payload: MeasurementCreate): Promise<MeasurementRead> {
  const { data } = await apiClient.post<MeasurementRead>('/measurements', payload);
  return data;
}

export async function listMeasurements(params: MeasurementListParams = {}): Promise<MeasurementRead[]> {
  const { data } = await apiClient.get<MeasurementRead[]>('/measurements', {
    params: compactParams({
      sensor_id: params.sensor_id,
      from: serializeDate(params.from),
      to: serializeDate(params.to),
      limit: params.limit,
    }),
  });

  return data;
}

export async function getLatestMeasurements(device_id: number): Promise<MeasurementRead[]> {
  const { data } = await apiClient.get<MeasurementRead[]>('/measurements/latest', {
    params: { device_id },
  });
  return data;
}

export async function exportMeasurementsCsv(
  params: MeasurementExportParams,
): Promise<{ blob: Blob; filename: string }> {
  const response = await apiClient.get<Blob>('/measurements/export', {
    params: compactParams({
      sensor_id: params.sensor_id,
      format: params.format ?? 'csv',
    }),
    responseType: 'blob',
  });

  const header = response.headers['content-disposition'];
  const filenameMatch = typeof header === 'string' ? /filename="?([^\"]+)"?/i.exec(header) : null;

  return {
    blob: response.data,
    filename: filenameMatch?.[1] ?? `measurements-${params.sensor_id}.csv`,
  };
}
