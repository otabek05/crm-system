import { api } from './client';
import type { Maintenance } from '../types';
import type { FileRecord } from '../types';

interface ApiResponse<T> { data: T }

export const maintenanceApi = {
  list: (projectId: string, status?: string) =>
    api.get<ApiResponse<Maintenance[]>>('/maintenance', { params: { projectId, status } }).then(r => r.data.data),

  create: (data: { title: string; content?: string; projectId: string; assignedTo?: string; tags?: string[] }) =>
    api.post<ApiResponse<Maintenance>>('/maintenance', data).then(r => r.data.data),

  get: (id: string) =>
    api.get<ApiResponse<Maintenance>>(`/maintenance/${id}`).then(r => r.data.data),

  update: (id: string, data: Partial<{ title: string; content: string; status: string; assignedTo: string; tags: string[] }>) =>
    api.put<ApiResponse<Maintenance>>(`/maintenance/${id}`, data).then(r => r.data.data),

  delete: (id: string) =>
    api.delete(`/maintenance/${id}`),

  addComment: (id: string, text: string) =>
    api.post<ApiResponse<any>>(`/maintenance/${id}/comments`, { text }).then(r => r.data.data),

  updateReviewers: (id: string, reviewers: string[]) =>
    api.put<ApiResponse<Maintenance>>(`/maintenance/${id}/reviewers`, { reviewers }).then(r => r.data.data),

  attachFile: (id: string, fileId: string) =>
    api.post<ApiResponse<Maintenance>>(`/maintenance/${id}/files`, { fileId }).then(r => r.data.data),

  listFiles: (id: string) =>
    api.get<ApiResponse<FileRecord[]>>(`/maintenance/${id}/files`).then(r => r.data.data),
};
