import axios from 'axios';
import type { AxiosResponse } from 'axios';
import { toast } from 'react-toastify';
import { API_BASE } from './baseUrl';

const BASE_URL = API_BASE;

export interface ApiResponse<T = unknown> {
  statusCode: number;
  message: string;
  data: T;
}

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Attach token on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle responses and errors globally
api.interceptors.response.use(
  (res: AxiosResponse<ApiResponse>) => {
    // Successful response — optionally log the message
    return res;
  },
  async (error) => {
    const original = error.config;

    // Auto-refresh on 401
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post<ApiResponse<{ tokens: { accessToken: string; refreshToken: string } }>>(
            `${BASE_URL}/auth/refresh`,
            { refreshToken }
          );
          const tokens = data.data.tokens;
          localStorage.setItem('accessToken', tokens.accessToken);
          localStorage.setItem('refreshToken', tokens.refreshToken);
          original.headers.Authorization = `Bearer ${tokens.accessToken}`;
          return api(original);
        } catch {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          window.location.href = '/login';
          return Promise.reject(error);
        }
      } else {
        window.location.href = '/login';
        return Promise.reject(error);
      }
    }

    // Extract message from our standard response format
    const message: string =
      error.response?.data?.message ??
      error.message ??
      'An unexpected error occurred';

    // Show error toast (skip for 401 as it's handled above)
    if (error.response?.status !== 401) {
      toast.error(message);
    }

    return Promise.reject(error);
  }
);

// Helper to extract data from our standard response wrapper
export function unwrap<T>(res: AxiosResponse<ApiResponse<T>>): T {
  return res.data.data;
}

export function unwrapMessage(res: AxiosResponse<ApiResponse>): string {
  return res.data.message;
}
