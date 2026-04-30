import { apiClient } from './axios';

import type { SiteCreate, SiteRead, SiteUpdate } from '../types';

export async function listSites(): Promise<SiteRead[]> {
  const { data } = await apiClient.get<SiteRead[]>('/sites');
  return data;
}

export async function createSite(payload: SiteCreate): Promise<SiteRead> {
  const { data } = await apiClient.post<SiteRead>('/sites', payload);
  return data;
}

export async function getSite(site_id: number): Promise<SiteRead> {
  const { data } = await apiClient.get<SiteRead>(`/sites/${site_id}`);
  return data;
}

export async function updateSite(site_id: number, payload: SiteUpdate): Promise<SiteRead> {
  const { data } = await apiClient.patch<SiteRead>(`/sites/${site_id}`, payload);
  return data;
}

export async function deleteSite(site_id: number): Promise<void> {
  await apiClient.delete(`/sites/${site_id}`);
}
