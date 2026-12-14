import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { purgeTenantBrowserCaches } from '../lib/offlineSync/idbPersister';

export const TOKEN_STORAGE_KEY = 'shogun_jwt_token';

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

/**
 * Normalize relative endpoint paths so `/v1/foo`, `/api/v1/foo`, `/api/foo`, and `/foo`
 * all resolve cleanly against `baseURL` (`/api/v1`) without `/api/v1/v1` or `/api/api` duplication.
 */
export function normalizeApiV1Path(rawUrl?: string): string | undefined {
  if (!rawUrl || /^https?:\/\//i.test(rawUrl)) return rawUrl;
  let normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  if (normalized.startsWith('/api/v1/')) {
    normalized = normalized.slice('/api/v1'.length);
  } else if (normalized === '/api/v1') {
    normalized = '/';
  } else if (normalized.startsWith('/v1/')) {
    normalized = normalized.slice('/v1'.length);
  } else if (normalized.startsWith('/api/')) {
    normalized = normalized.slice('/api'.length);
  }
  return normalized;
}

export const api: AxiosInstance = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    config.url = normalizeApiV1Path(config.url);
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      void purgeTenantBrowserCaches();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shogun:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export const apiClient = {
  get: <T = any>(url: string, config?: AxiosRequestConfig) =>
    api.get<T>(url, config).then((res) => res.data),

  post: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) =>
    api.post<T>(url, data, config).then((res) => res.data),

  put: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) =>
    api.put<T>(url, data, config).then((res) => res.data),

  patch: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) =>
    api.patch<T>(url, data, config).then((res) => res.data),

  delete: <T = any>(url: string, config?: AxiosRequestConfig) =>
    api.delete<T>(url, config).then((res) => res.data),
};

export default api;
