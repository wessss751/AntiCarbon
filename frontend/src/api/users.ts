import { apiClient } from './axios';

import type { UserCreate, UserRead, UserUpdate } from '../types';

export async function getCurrentUser(): Promise<UserRead> {
  const { data } = await apiClient.get<UserRead>('/users/me');
  return data;
}

export async function listUsers(): Promise<UserRead[]> {
  const { data } = await apiClient.get<UserRead[]>('/users');
  return data;
}

export async function createUser(payload: UserCreate): Promise<UserRead> {
  const { data } = await apiClient.post<UserRead>('/users', payload);
  return data;
}

export async function getUser(user_id: number): Promise<UserRead> {
  const { data } = await apiClient.get<UserRead>(`/users/${user_id}`);
  return data;
}

export async function updateUser(user_id: number, payload: UserUpdate): Promise<UserRead> {
  const { data } = await apiClient.patch<UserRead>(`/users/${user_id}`, payload);
  return data;
}

export async function deleteUser(user_id: number): Promise<void> {
  await apiClient.delete(`/users/${user_id}`);
}
