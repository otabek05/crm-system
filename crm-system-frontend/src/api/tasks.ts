import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { Task, TaskStatus, TaskPriority, ChecklistItem } from '../types';

export const tasksApi = {
  list: async (projectId: string, params?: { status?: TaskStatus; assignee?: string }) => {
    const res = await api.get<ApiResponse<Task[]>>('/tasks', { params: { projectId, ...params } });
    return unwrap(res);
  },

  get: async (id: string) => {
    const res = await api.get<ApiResponse<Task>>(`/tasks/${id}`);
    return unwrap(res);
  },

  create: async (data: {
    title: string;
    description?: string;
    projectId: string;
    priority?: TaskPriority;
    dueDate?: string;
    assignedTo?: string[];
    tags?: string[];
    estimatedHours?: number;
  }) => {
    const res = await api.post<ApiResponse<Task>>('/tasks', data);
    return unwrap(res);
  },

  update: async (id: string, data: Partial<{
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
    assignedTo: string[];
    tags: string[];
    estimatedHours: number;
    actualHours: number;
  }>) => {
    const res = await api.put<ApiResponse<Task>>(`/tasks/${id}`, data);
    return unwrap(res);
  },

  delete: async (id: string) => {
    const res = await api.delete<ApiResponse<null>>(`/tasks/${id}`);
    return unwrap(res);
  },

  addComment: async (taskId: string, text: string) => {
    const res = await api.post<ApiResponse<null>>(`/tasks/${taskId}/comments`, { text });
    return unwrap(res);
  },

  deleteComment: async (taskId: string, commentId: string) => {
    const res = await api.delete<ApiResponse<null>>(`/tasks/${taskId}/comments/${commentId}`);
    return unwrap(res);
  },

  updateChecklist: async (taskId: string, items: ChecklistItem[]) => {
    const res = await api.put<ApiResponse<Task>>(`/tasks/${taskId}/checklist`, { items });
    return unwrap(res);
  },

  requestReview: async (taskId: string) => {
    const res = await api.post<ApiResponse<Task>>(`/tasks/${taskId}/request-review`);
    return unwrap(res);
  },

  submitReview: async (taskId: string, decision: 'approved' | 'changes_requested', comment?: string) => {
    const res = await api.post<ApiResponse<Task>>(`/tasks/${taskId}/review`, { decision, comment });
    return unwrap(res);
  },

  attachFile: async (taskId: string, fileId: string) => {
    const res = await api.post<ApiResponse<Task>>(`/tasks/${taskId}/files`, { fileId });
    return unwrap(res);
  },

  detachFile: async (taskId: string, fileId: string) => {
    const res = await api.delete<ApiResponse<null>>(`/tasks/${taskId}/files/${fileId}`);
    return unwrap(res);
  },
};
