import { api } from './client';
import type { Issue } from '../types';

interface ApiResponse<T> { data: T }

export const issuesApi = {
  list: (projectId: string, status?: string, priority?: string) =>
    api.get<ApiResponse<Issue[]>>('/issues', { params: { projectId, status, priority } }).then(r => r.data.data),

  create: (data: { title: string; description?: string; projectId: string; priority?: string; assignedTo?: string; tags?: string[] }) =>
    api.post<ApiResponse<Issue>>('/issues', data).then(r => r.data.data),

  get: (id: string) =>
    api.get<ApiResponse<Issue>>(`/issues/${id}`).then(r => r.data.data),

  update: (id: string, data: Partial<{ title: string; description: string; status: string; priority: string; assignedTo: string; tags: string[] }>) =>
    api.put<ApiResponse<Issue>>(`/issues/${id}`, data).then(r => r.data.data),

  delete: (id: string) =>
    api.delete(`/issues/${id}`),

  addComment: (id: string, text: string) =>
    api.post(`/issues/${id}/comments`, { text }),

  requestReview: (id: string, reviewerId: string) =>
    api.post<ApiResponse<Issue>>(`/issues/${id}/request-review`, { reviewerId }).then(r => r.data.data),

  submitReview: (id: string, action: 'approve' | 'request-changes', note?: string) =>
    api.post<ApiResponse<Issue>>(`/issues/${id}/review`, { action, note }).then(r => r.data.data),
};
