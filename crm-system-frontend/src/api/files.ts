import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { FileRecord } from '../types';

export const filesApi = {
  upload: async (
    file: File,
    opts?: {
      documentId?: string;
      projectId?: string;
      /** "docs" | "maintenance" */
      module?: string;
      /** "internal" (embedded in content) | "external" (sidebar attachment) */
      category?: string;
    },
    onProgress?: (pct: number) => void
  ) => {
    const form = new FormData();
    form.append('file', file);
    if (opts?.documentId) form.append('documentId', opts.documentId);
    if (opts?.projectId)  form.append('projectId', opts.projectId);
    if (opts?.module)     form.append('module', opts.module);
    if (opts?.category)   form.append('category', opts.category);

    const token = localStorage.getItem('accessToken');
    const res = await api.post<ApiResponse<FileRecord>>('/files/upload', form, {
      headers: {
        'Content-Type': undefined, // let Axios/browser set multipart boundary automatically
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      onUploadProgress: (e) => {
        if (e.total && onProgress) {
          onProgress(Math.round((e.loaded * 100) / e.total));
        }
      },
    });
    return unwrap(res);
  },

  get: async (id: string) => {
    const res = await api.get<ApiResponse<FileRecord>>(`/files/${id}`);
    return unwrap(res);
  },

  listByDocument: async (docId: string) => {
    const res = await api.get<ApiResponse<FileRecord[]>>(`/documents/${docId}/files`);
    return unwrap(res);
  },

  delete: async (id: string) => {
    const res = await api.delete<ApiResponse<null>>(`/files/${id}`);
    return unwrap(res);
  },
};

// Convenience wrappers used by task attachments
export const uploadFile = (file: File) => filesApi.upload(file);
export const getFileMeta = (id: string) => filesApi.get(id);
