import { api } from './client';
import type { NotifPrefs } from '../types';

export type NotifType =
  | 'new_issue' | 'issue_comment' | 'new_task' | 'task_assigned'
  | 'new_calendar_event' | 'new_document' | 'new_member' | 'general';

export interface Notification {
  id: string;
  type: NotifType;
  title: string;
  message: string;
  isRead: boolean;
  actionURL?: string;
  createdAt: string;
}

interface Res<T> { data: T }

export const notificationsApi = {
  list: () => api.get<Res<{ items: Notification[]; unread: number }>>('/notifications').then(r => r.data.data),
  markRead: (id: string) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
  updatePreferences: (prefs: NotifPrefs) =>
    api.put('/users/me/preferences', { notifications: prefs }).then(r => r.data),
};
