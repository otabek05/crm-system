import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { Project, MemberRole } from '../types';

export const projectsApi = {
  list: async (rootOnly = false) => {
    const res = await api.get<ApiResponse<Project[]>>('/projects', { params: { rootOnly } });
    return unwrap(res);
  },

  children: async (projectId: string) => {
    const res = await api.get<ApiResponse<Project[]>>(`/projects/${projectId}/children`);
    return unwrap(res);
  },

  get: async (id: string) => {
    const res = await api.get<ApiResponse<Project>>(`/projects/${id}`);
    return unwrap(res);
  },

  create: async (data: { name: string; description?: string; isPublic?: boolean; tags?: string[]; parentId?: string; color?: string; icon?: string }) => {
    const res = await api.post<ApiResponse<Project>>('/projects', data);
    return unwrap(res);
  },

  update: async (id: string, data: Partial<Pick<Project, 'name' | 'description' | 'isPublic' | 'tags'> & { overview: string }>) => {
    const res = await api.put<ApiResponse<Project>>(`/projects/${id}`, data);
    return unwrap(res);
  },

  delete: async (id: string) => {
    const res = await api.delete<ApiResponse<null>>(`/projects/${id}`);
    return unwrap(res);
  },

  addMember: async (projectId: string, userId: string, role: MemberRole) => {
    const res = await api.post<ApiResponse<null>>(`/projects/${projectId}/members`, { userId, role });
    return unwrap(res);
  },

  updateMemberRole: async (projectId: string, userId: string, role: MemberRole) => {
    const res = await api.put<ApiResponse<null>>(`/projects/${projectId}/members/${userId}`, { role });
    return unwrap(res);
  },

  removeMember: async (projectId: string, userId: string) => {
    const res = await api.delete<ApiResponse<null>>(`/projects/${projectId}/members/${userId}`);
    return unwrap(res);
  },
};
