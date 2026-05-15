import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { Document, DocumentHistory, DocStatus, DocVisibility } from '../types';

export const documentsApi = {
  list: async (projectId: string, status?: DocStatus) => {
    const res = await api.get<ApiResponse<Document[]>>('/documents', { params: { projectId, status } });
    return unwrap(res);
  },

  get: async (id: string) => {
    const res = await api.get<ApiResponse<Document>>(`/documents/${id}`);
    return unwrap(res);
  },

  create: async (data: {
    title: string;
    content?: string;
    projectId: string;
    description?: string;
    tags?: string[];
    visibility?: DocVisibility;
  }) => {
    const res = await api.post<ApiResponse<Document>>('/documents', data);
    return unwrap(res);
  },

  update: async (id: string, data: {
    title?: string;
    content?: string;
    description?: string;
    tags?: string[];
    visibility?: DocVisibility;
    status?: DocStatus;
    changeDescription?: string;
  }) => {
    const res = await api.put<ApiResponse<Document>>(`/documents/${id}`, data);
    return unwrap(res);
  },

  delete: async (id: string) => {
    const res = await api.delete<ApiResponse<null>>(`/documents/${id}`);
    return unwrap(res);
  },

  getVersions: async (id: string) => {
    const res = await api.get<ApiResponse<DocumentHistory[]>>(`/documents/${id}/versions`);
    return unwrap(res);
  },

  search: async (q: string, projectId?: string) => {
    const res = await api.get<ApiResponse<Document[]>>('/documents/search', { params: { q, projectId } });
    return unwrap(res);
  },
};
