import { useEffect, useMemo } from 'react';

import axios from 'axios';
import { useMutation, useQuery } from '@tanstack/react-query';

import { login, logout } from '../api/auth';
import { authChangeEventName } from '../api/axios';
import { getCurrentUser } from '../api/users';
import { useAuthStore } from '../stores/authStore';
import type { LoginRequest, TokenData, UserRole } from '../types';

function decodeAccessToken(accessToken?: string | null): TokenData | null {
  if (!accessToken) {
    return null;
  }

  try {
    const [, payload] = accessToken.split('.');
    if (!payload) {
      return null;
    }

    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const decoded = JSON.parse(window.atob(padded)) as {
      sub?: string;
      type?: string;
      exp?: number;
    };

    if (!decoded.sub || !decoded.type) {
      return null;
    }

    return {
      user_id: Number(decoded.sub),
      token_type: decoded.type,
      expires_at: decoded.exp ? new Date(decoded.exp * 1000).toISOString() : null,
    };
  } catch {
    return null;
  }
}

function emailToFallbackName(email?: string | null): string | null {
  if (!email) {
    return null;
  }

  const localPart = email.split('@')[0];
  return localPart
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function useAuth() {
  const {
    user,
    role,
    accessToken,
    refreshToken,
    tokenType,
    isAuthenticated,
    isHydrated,
    setSession,
    updateUser,
    syncFromStorage,
    clearSession,
  } = useAuthStore();

  const tokenData = useMemo(() => decodeAccessToken(accessToken), [accessToken]);

  useEffect(() => {
    syncFromStorage();

    const handleSync = () => {
      syncFromStorage();
    };

    window.addEventListener(authChangeEventName, handleSync);
    return () => {
      window.removeEventListener(authChangeEventName, handleSync);
    };
  }, [syncFromStorage]);

  useEffect(() => {
    if (!tokenData?.user_id) {
      return;
    }

    if (user?.id === tokenData.user_id) {
      return;
    }

    updateUser({
      id: tokenData.user_id,
      full_name: user?.full_name ?? null,
      email: user?.email ?? null,
      role: user?.role ?? null,
      created_at: user?.created_at ?? null,
      is_active: user?.is_active ?? null,
    });
  }, [tokenData?.user_id, updateUser, user?.created_at, user?.email, user?.full_name, user?.id, user?.is_active, user?.role]);

  const currentUserQuery = useQuery({
    queryKey: ['auth', 'current-user', tokenData?.user_id],
    enabled: isAuthenticated && Boolean(tokenData?.user_id),
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      if (!tokenData?.user_id) {
        return null;
      }

      try {
        return await getCurrentUser();
      } catch (error) {
        if (axios.isAxiosError(error) && [401, 403, 404].includes(error.response?.status ?? 0)) {
          return null;
        }

        throw error;
      }
    },
  });

  useEffect(() => {
    if (!currentUserQuery.data) {
      return;
    }

    updateUser(currentUserQuery.data);
  }, [currentUserQuery.data, updateUser]);

  const loginMutation = useMutation({
    mutationFn: (payload: LoginRequest) => login(payload),
    onSuccess: (tokens, payload) => {
      setSession(tokens, {
        email: payload.email,
        full_name: emailToFallbackName(payload.email),
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => logout({ refresh_token: refreshToken }),
    onSettled: () => {
      clearSession();
    },
  });

  const canAccessRole = (allowedRoles?: UserRole[]): boolean => {
    if (!allowedRoles || allowedRoles.length === 0) {
      return true;
    }

    if (!role) {
      return !allowedRoles.includes('admin');
    }

    return allowedRoles.includes(role);
  };

  return {
    user,
    role,
    accessToken,
    refreshToken,
    tokenType,
    tokenData,
    isAuthenticated,
    isHydrated,
    loginMutation,
    logoutMutation,
    currentUserQuery,
    canAccessRole,
  };
}
