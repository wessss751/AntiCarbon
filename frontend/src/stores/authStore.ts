import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  clearStoredTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredTokenType,
} from '../api/axios';
import type { Token, UserRead, UserRole } from '../types';

export interface AuthUser {
  id: number | null;
  full_name: string | null;
  email: string | null;
  role: UserRole | null;
  created_at: string | null;
  is_active: boolean | null;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  tokenType: string;
  role: UserRole | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  setSession: (tokens: Pick<Token, 'access_token'> & Partial<Token>, user?: Partial<AuthUser> | null) => void;
  updateUser: (user: Partial<AuthUser> | UserRead) => void;
  syncFromStorage: () => void;
  clearSession: () => void;
  finishHydration: () => void;
}

function toAuthUser(user?: Partial<AuthUser> | UserRead | null): AuthUser | null {
  if (!user) {
    return null;
  }

  return {
    id: user.id ?? null,
    full_name: user.full_name ?? null,
    email: user.email ?? null,
    role: user.role ?? null,
    created_at: user.created_at ?? null,
    is_active: user.is_active ?? null,
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: getStoredAccessToken(),
      refreshToken: getStoredRefreshToken(),
      tokenType: getStoredTokenType(),
      role: null,
      isAuthenticated: Boolean(getStoredAccessToken()),
      isHydrated: false,
      setSession: (tokens, user) => {
        const existingUser = get().user;
        const nextUser = toAuthUser({
          ...existingUser,
          ...user,
        });

        set({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token ?? getStoredRefreshToken(),
          tokenType: tokens.token_type ?? getStoredTokenType(),
          user: nextUser,
          role: nextUser?.role ?? existingUser?.role ?? null,
          isAuthenticated: Boolean(tokens.access_token),
        });
      },
      updateUser: (user) => {
        const existingUser = get().user;
        const nextUser = toAuthUser({
          ...existingUser,
          ...user,
        });

        set({
          user: nextUser,
          role: nextUser?.role ?? null,
        });
      },
      syncFromStorage: () => {
        const accessToken = getStoredAccessToken();
        const refreshToken = getStoredRefreshToken();
        const tokenType = getStoredTokenType();

        set({
          accessToken,
          refreshToken,
          tokenType,
          isAuthenticated: Boolean(accessToken),
        });
      },
      clearSession: () => {
        clearStoredTokens();
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          tokenType: 'bearer',
          role: null,
          isAuthenticated: false,
        });
      },
      finishHydration: () => {
        set({ isHydrated: true });
      },
    }),
    {
      name: 'anticarbon-auth-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        tokenType: state.tokenType,
        role: state.role,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        state?.syncFromStorage();
        state?.finishHydration();
      },
    },
  ),
);
