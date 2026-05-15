import { api } from './client';

export interface Organization {
  id: string;
  name: string;
  description?: string;
  color?: string;
  logoUrl?: string;
}

interface Res<T> { data: T }

export const orgApi = {
  get: () => api.get<Res<Organization>>('/org').then(r => r.data.data),
  update: (data: Partial<Organization>) => api.put<Res<Organization>>('/org', data).then(r => r.data.data),
};
