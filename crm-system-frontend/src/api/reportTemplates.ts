import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { ReportTemplate } from '../types';

export const reportTemplatesApi = {
  list: () =>
    api.get<ApiResponse<ReportTemplate[]>>('/report-templates').then(r => unwrap(r)),

  create: (data: { name: string; icon?: string; desc?: string; content: string }) =>
    api.post<ApiResponse<ReportTemplate>>('/report-templates', data).then(r => unwrap(r)),

  update: (id: string, data: { name?: string; icon?: string; desc?: string; content?: string }) =>
    api.put<ApiResponse<ReportTemplate>>(`/report-templates/${id}`, data).then(r => unwrap(r)),

  delete: (id: string) =>
    api.delete<ApiResponse<null>>(`/report-templates/${id}`).then(r => unwrap(r)),
};
