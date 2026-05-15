import { api, unwrap } from './client';
import type { ApiResponse } from './client';
import type { CalendarEvent, AttendeeStatus } from '../types';

export const calendarApi = {
  list: async (from?: string, to?: string, projectId?: string) => {
    const res = await api.get<ApiResponse<CalendarEvent[]>>('/events', { params: { from, to, projectId } });
    return unwrap(res);
  },

  get: async (id: string) => {
    const res = await api.get<ApiResponse<CalendarEvent>>(`/events/${id}`);
    return unwrap(res);
  },

  create: async (data: {
    title: string;
    description?: string;
    startTime: string;
    endTime: string;
    timezone?: string;
    location?: string;
    isRecurring?: boolean;
    recurrenceRule?: string;
    reminderMinutes?: number[];
    color?: string;
    isPublic?: boolean;
    attendeeIds?: string[];
    projectId?: string;
  }) => {
    const res = await api.post<ApiResponse<CalendarEvent>>('/events', data);
    return unwrap(res);
  },

  update: async (id: string, data: Partial<{
    title: string;
    description: string;
    startTime: string;
    endTime: string;
    location: string;
    color: string;
    isPublic: boolean;
  }>) => {
    const res = await api.put<ApiResponse<CalendarEvent>>(`/events/${id}`, data);
    return unwrap(res);
  },

  delete: async (id: string) => {
    const res = await api.delete<ApiResponse<null>>(`/events/${id}`);
    return unwrap(res);
  },

  updateAttendance: async (eventId: string, status: AttendeeStatus) => {
    const res = await api.post<ApiResponse<null>>(`/events/${eventId}/attend`, { status });
    return unwrap(res);
  },
};
