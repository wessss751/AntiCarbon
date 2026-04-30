import { apiClient, compactParams } from './axios';

import type { PredictionRead, PredictionTriggerResponse } from '../types';

export interface PredictionListParams {
  sensor_id?: number;
  horizon?: number;
}

export interface PredictionTriggerParams {
  sensor_id?: number;
  horizon?: number;
}

export async function listPredictions(params: PredictionListParams = {}): Promise<PredictionRead[]> {
  const { data } = await apiClient.get<PredictionRead[]>('/predictions', {
    params: compactParams(params),
  });
  return data;
}

export async function triggerPredictions(
  params: PredictionTriggerParams = {},
): Promise<PredictionTriggerResponse> {
  const { data } = await apiClient.post<PredictionTriggerResponse>('/predictions/trigger', null, {
    params: compactParams(params),
  });
  return data;
}

export async function getLatestPrediction(sensor_id: number): Promise<PredictionRead> {
  const { data } = await apiClient.get<PredictionRead>('/predictions/latest', {
    params: { sensor_id },
  });
  return data;
}
