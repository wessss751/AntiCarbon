import { apiClient, compactParams } from './axios';

import type { ReportCreate, ReportRead } from '../types';

export interface ReportListParams {
  site_id?: number;
}

export interface DownloadedReport {
  blob: Blob;
  filename: string;
}

export async function listReports(params: ReportListParams = {}): Promise<ReportRead[]> {
  const { data } = await apiClient.get<ReportRead[]>('/reports', {
    params: compactParams(params),
  });
  return data;
}

export async function generateReport(payload: ReportCreate): Promise<ReportRead> {
  const { data } = await apiClient.post<ReportRead>('/reports/generate', payload);
  return data;
}

export async function downloadReport(report_id: number): Promise<DownloadedReport> {
  const response = await apiClient.get<Blob>(`/reports/${report_id}/download`, {
    responseType: 'blob',
  });

  const header = response.headers['content-disposition'];
  const filenameMatch = typeof header === 'string' ? /filename="?([^\"]+)"?/i.exec(header) : null;

  return {
    blob: response.data,
    filename: filenameMatch?.[1] ?? `report-${report_id}`,
  };
}
