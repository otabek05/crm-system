import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { User } from '../types';

export const adminApi = {
  listUsers: async () => {
    const res = await api.get<ApiResponse<User[]>>('/admin/users');
    return unwrap(res);
  },

  updateRole: async (userId: string, role: 'admin' | 'user' | 'employee') => {
    const res = await api.put<ApiResponse<User>>(`/admin/users/${userId}/role`, { role });
    return unwrap(res);
  },

  createUser: async (data: {
    name: string; email: string; password: string; role?: string;
    occupation?: string; department?: string; phone?: string; bio?: string;
  }) => {
    const res = await api.post<ApiResponse<User>>('/admin/users', data);
    return unwrap(res);
  },

  updateUser: async (userId: string, data: {
    name?: string; occupation?: string; department?: string; phone?: string; bio?: string;
  }) => {
    const res = await api.patch<ApiResponse<User>>(`/admin/users/${userId}`, data);
    return unwrap(res);
  },

  deleteUser: async (userId: string) => {
    const res = await api.delete<ApiResponse<null>>(`/admin/users/${userId}`);
    return unwrap(res);
  },
};
