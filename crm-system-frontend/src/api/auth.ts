import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { User, UserPreferences, AuthResponse } from '../types';

export const authApi = {
  register: async (data: { name: string; email: string; password: string }) => {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/register', data);
    return unwrap(res);
  },

  login: async (data: { email: string; password: string }) => {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);
    return unwrap(res);
  },

  refresh: async (refreshToken: string) => {
    const res = await api.post<ApiResponse<{ tokens: AuthResponse['tokens'] }>>('/auth/refresh', { refreshToken });
    return unwrap(res);
  },

  me: async () => {
    const res = await api.get<ApiResponse<User>>('/users/me');
    return unwrap(res);
  },

  updateMe: async (data: Partial<Pick<User, 'name' | 'avatarUrl' | 'bio'>>) => {
    const res = await api.put<ApiResponse<User>>('/users/me', data);
    return unwrap(res);
  },

  updatePreferences: async (prefs: Partial<UserPreferences>) => {
    const res = await api.put<ApiResponse<{ preferences: UserPreferences }>>('/users/me/preferences', prefs);
    return unwrap(res);
  },
};
