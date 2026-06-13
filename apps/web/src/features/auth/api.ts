import {
  createUserWithEmailAndPassword,
  getIdToken,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { useQuery } from '@tanstack/react-query';
import type { AuthSession, UserDoc } from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { firebaseAuth } from '@/lib/firebase';
import { queryClient, queryKeys } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth-store';

export async function login({ email, password }: { email: string; password: string }): Promise<void> {
  try {
    const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
    const idToken = await getIdToken(credential.user);
    const session = await api.post<AuthSession>('/auth/session', { idToken });
    useAuthStore.getState().setSession(session.user, session.tokens);
  } catch (err: unknown) {
    const code = (err as { code?: string }).code;
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      throw new Error('Invalid email or password.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('Too many attempts. Please try again later.');
    }
    if (code === 'auth/user-disabled') {
      throw new Error('This account has been disabled. Contact HR.');
    }
    throw err;
  }
}

export async function register({
  displayName,
  email,
  password,
}: {
  displayName: string;
  email: string;
  password: string;
}): Promise<void> {
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  try {
    const idToken = await getIdToken(credential.user);
    const session = await api.post<AuthSession>('/auth/register', { idToken, displayName });
    useAuthStore.getState().setSession(session.user, session.tokens);
  } catch (err) {
    await credential.user.delete().catch(() => null);
    throw err;
  }
}

export async function logout(): Promise<void> {
  try {
    const tokens = useAuthStore.getState().tokens;
    if (tokens?.refreshToken) {
      await api.post('/auth/logout', { refreshToken: tokens.refreshToken }).catch(() => null);
    }
    await firebaseAuth.signOut().catch(() => null);
  } finally {
    useAuthStore.getState().clearSession();
    queryClient.clear();
  }
}

export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email });
}

export async function resendVerification(): Promise<void> {
  await api.post('/auth/verify-email/resend');
}

export function useMe() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      const updatedUser = await api.get<UserDoc>('/auth/me');
      useAuthStore.getState().setUser(updatedUser);
      return updatedUser;
    },
    enabled: !!user,
    staleTime: 60_000,
  });
}
