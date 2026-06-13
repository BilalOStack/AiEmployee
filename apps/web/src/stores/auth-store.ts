import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  roleHasPermission,
  type AuthTokens,
  type Permission,
  type UserDoc,
} from '@worksphere/shared';

interface AuthState {
  user: UserDoc | null;
  tokens: AuthTokens | null;
  /** True once the persisted session has been rehydrated and validated. */
  initialized: boolean;
  setSession: (user: UserDoc, tokens: AuthTokens) => void;
  setUser: (user: UserDoc) => void;
  setTokens: (tokens: AuthTokens) => void;
  setInitialized: () => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      tokens: null,
      initialized: false,
      setSession: (user, tokens) => set({ user, tokens }),
      setUser: (user) => set({ user }),
      setTokens: (tokens) => set({ tokens }),
      setInitialized: () => set({ initialized: true }),
      clearSession: () => set({ user: null, tokens: null }),
    }),
    {
      name: 'worksphere-auth',
      partialize: (s) => ({ user: s.user, tokens: s.tokens }),
      onRehydrateStorage: () => (state) => state?.setInitialized(),
    },
  ),
);

/** Permission hook — components gate UI with `can(PERMISSIONS.X)`. */
export function usePermissions() {
  const user = useAuthStore((s) => s.user);
  return {
    role: user?.role ?? null,
    can: (permission: Permission) => (user ? roleHasPermission(user.role, permission) : false),
  };
}
