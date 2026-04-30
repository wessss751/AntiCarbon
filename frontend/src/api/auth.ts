import { apiClient, clearStoredTokens, persistStoredTokens } from './axios';

import type { LoginRequest, LogoutRequest, LogoutResponse, RefreshRequest, Token } from '../types';

export async function login(payload: LoginRequest): Promise<Token> {
  const { data } = await apiClient.post<Token>('/auth/login', payload);
  persistStoredTokens(data);
  return data;
}

export async function refreshSession(payload: RefreshRequest): Promise<Token> {
  const { data } = await apiClient.post<Token>('/auth/refresh', payload);
  persistStoredTokens(data);
  return data;
}

export async function logout(payload: LogoutRequest = {}): Promise<LogoutResponse> {
  try {
    const { data } = await apiClient.post<LogoutResponse>('/auth/logout', payload);
    return data;
  } finally {
    clearStoredTokens();
  }
}
