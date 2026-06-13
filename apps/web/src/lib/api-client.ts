import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError, ApiResponse, AuthTokens, PaginationMeta } from '@worksphere/shared';
import { useAuthStore } from '@/stores/auth-store';

/**
 * API abstraction layer. All server access goes through `api.*` —
 * components and hooks never import axios directly.
 *
 * Handles: bearer injection, 401 -> refresh -> replay (single-flight),
 * and unwrapping of the { success, data, meta } envelope.
 */
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
});

client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().tokens?.accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** Single-flight refresh: concurrent 401s await one refresh request. */
let refreshPromise: Promise<AuthTokens | null> | null = null;

async function refreshTokens(): Promise<AuthTokens | null> {
  const { tokens } = useAuthStore.getState();
  if (!tokens?.refreshToken) return null;
  try {
    const { data } = await axios.post<ApiResponse<AuthTokens>>(`${BASE_URL}/auth/refresh`, {
      refreshToken: tokens.refreshToken,
    });
    if (!data.success) return null;
    useAuthStore.getState().setTokens(data.data);
    return data.data;
  } catch {
    return null;
  }
}

client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const code = error.response?.data?.error?.code;

    if (error.response?.status === 401 && code === 'TOKEN_EXPIRED' && original && !original._retried) {
      original._retried = true;
      refreshPromise ??= refreshTokens().finally(() => {
        refreshPromise = null;
      });
      const newTokens = await refreshPromise;
      if (newTokens) {
        original.headers.Authorization = `Bearer ${newTokens.accessToken}`;
        return client(original);
      }
      useAuthStore.getState().clearSession();
    }

    return Promise.reject(toApiClientError(error));
  },
);

/** Normalized error every caller can rely on. */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

function toApiClientError(error: AxiosError<ApiError>): ApiClientError {
  const payload = error.response?.data;
  if (payload && payload.success === false) {
    return new ApiClientError(
      payload.error.message,
      payload.error.code,
      error.response?.status ?? 0,
      payload.error.details,
    );
  }
  if (error.code === 'ECONNABORTED') {
    return new ApiClientError('The request timed out. Please try again.', 'TIMEOUT', 0);
  }
  return new ApiClientError(
    'Unable to reach the server. Check your connection.',
    'NETWORK_ERROR',
    error.response?.status ?? 0,
  );
}

export interface Paginated<T> {
  items: T;
  meta: PaginationMeta;
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await client.request<ApiResponse<T>>(config);
  const body = response.data;
  if (!body.success) {
    throw new ApiClientError(body.error.message, body.error.code, response.status, body.error.details);
  }
  return body.data;
}

async function requestPaginated<T>(config: AxiosRequestConfig): Promise<Paginated<T>> {
  const response = await client.request<ApiResponse<T>>(config);
  const body = response.data;
  if (!body.success) {
    throw new ApiClientError(body.error.message, body.error.code, response.status, body.error.details);
  }
  return {
    items: body.data,
    meta: body.meta ?? { total: 0, page: 1, pageSize: 20, totalPages: 0 },
  };
}

export const api = {
  get: <T>(url: string, params?: Record<string, unknown>) => request<T>({ method: 'GET', url, params }),
  getPaginated: <T>(url: string, params?: Record<string, unknown>) =>
    requestPaginated<T>({ method: 'GET', url, params }),
  post: <T>(url: string, data?: unknown) => request<T>({ method: 'POST', url, data }),
  patch: <T>(url: string, data?: unknown) => request<T>({ method: 'PATCH', url, data }),
  put: <T>(url: string, data?: unknown) => request<T>({ method: 'PUT', url, data }),
  delete: <T>(url: string) => request<T>({ method: 'DELETE', url }),
  /** multipart upload helper for documents/avatars */
  upload: <T>(url: string, formData: FormData) =>
    request<T>({
      method: 'POST',
      url,
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120_000,
    }),
};
