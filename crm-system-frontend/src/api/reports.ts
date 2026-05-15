import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { Report, ReportPeriod } from '../types';

export const reportsApi = {
  list: async (params?: { projectId?: string; authorId?: string; period?: ReportPeriod }) => {
    const res = await api.get<ApiResponse<Report[]>>('/reports', { params });
    return unwrap(res);
  },

  get: async (id: string) => {
    const res = await api.get<ApiResponse<Report>>(`/reports/${id}`);
    return unwrap(res);
  },

  create: async (data: {
    title: string;
    content?: string;
    projectId?: string;
    period?: ReportPeriod;
    weekStart?: string;
    weekEnd?: string;
    tags?: string[];
  }) => {
    const res = await api.post<ApiResponse<Report>>('/reports', data);
    return unwrap(res);
  },

  update: async (id: string, data: { title?: string; content?: string; tags?: string[] }) => {
    const res = await api.put<ApiResponse<Report>>(`/reports/${id}`, data);
    return unwrap(res);
  },

  delete: async (id: string) => {
    const res = await api.delete<ApiResponse<null>>(`/reports/${id}`);
    return unwrap(res);
  },
};
