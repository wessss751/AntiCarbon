import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

import type { Token } from '../types';

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const ACCESS_TOKEN_KEY = 'anticarbon.access_token';
const REFRESH_TOKEN_KEY = 'anticarbon.refresh_token';
const TOKEN_TYPE_KEY = 'anticarbon.token_type';
const AUTH_CHANGE_EVENT = 'anticarbon:auth-changed';

let accessToken = readStorage(ACCESS_TOKEN_KEY);
let refreshToken = readStorage(REFRESH_TOKEN_KEY);
let tokenType = readStorage(TOKEN_TYPE_KEY) ?? 'bearer';
let refreshPromise: Promise<string | null> | null = null;

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors and keep the in-memory session alive.
  }
}

function removeStorage(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors and keep the in-memory session state consistent.
  }
}

function broadcastAuthChange(): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
}

function setAuthorizationHeader(
  request: InternalAxiosRequestConfig,
  headerValue: string,
): InternalAxiosRequestConfig {
  const headers = AxiosHeaders.from(request.headers);
  headers.set('Authorization', headerValue);
  request.headers = headers;
  return request;
}

function isAuthRequest(url?: string): boolean {
  if (!url) {
    return false;
  }

  return url.includes('/auth/login') || url.includes('/auth/refresh') || url.includes('/auth/logout');
}

async function requestAccessTokenRefresh(): Promise<string | null> {
  const currentRefreshToken = getStoredRefreshToken();

  if (!currentRefreshToken) {
    clearStoredTokens();
    return null;
  }

  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post<Token>('/auth/refresh', { refresh_token: currentRefreshToken })
      .then(({ data }) => {
        persistStoredTokens(data);
        return data.access_token;
      })
      .catch((error) => {
        clearStoredTokens();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export function compactParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params as Record<string, unknown>).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>;
}

export function getStoredAccessToken(): string | null {
  return accessToken;
}

export function getStoredRefreshToken(): string | null {
  return refreshToken;
}

export function getStoredTokenType(): string {
  return tokenType || 'bearer';
}

export function hasStoredSession(): boolean {
  return Boolean(accessToken);
}

export function persistStoredTokens(tokens: Pick<Token, 'access_token'> & Partial<Token>): void {
  accessToken = tokens.access_token;
  writeStorage(ACCESS_TOKEN_KEY, tokens.access_token);

  if (tokens.refresh_token) {
    refreshToken = tokens.refresh_token;
    writeStorage(REFRESH_TOKEN_KEY, tokens.refresh_token);
  }

  tokenType = tokens.token_type ?? tokenType ?? 'bearer';
  writeStorage(TOKEN_TYPE_KEY, tokenType);
  broadcastAuthChange();
}

export function clearStoredTokens(): void {
  accessToken = null;
  refreshToken = null;
  tokenType = 'bearer';

  removeStorage(ACCESS_TOKEN_KEY);
  removeStorage(REFRESH_TOKEN_KEY);
  removeStorage(TOKEN_TYPE_KEY);
  broadcastAuthChange();
}

export const authChangeEventName = AUTH_CHANGE_EVENT;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((request) => {
  const currentAccessToken = getStoredAccessToken();

  if (!currentAccessToken) {
    return request;
  }

  return setAuthorizationHeader(request, `${getStoredTokenType()} ${currentAccessToken}`);
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const shouldRefresh =
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthRequest(originalRequest.url) &&
      Boolean(getStoredRefreshToken());

    if (!shouldRefresh) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const nextAccessToken = await requestAccessTokenRefresh();

      if (!nextAccessToken) {
        return Promise.reject(error);
      }

      return apiClient(setAuthorizationHeader(originalRequest, `${getStoredTokenType()} ${nextAccessToken}`));
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);
