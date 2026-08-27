import { api } from './client';

export type SessionType = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
export type SessionStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

export type Session = {
  id: string;
  type: SessionType;
  status: SessionStatus;
  durationSeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  startedAt: string;
  pausedAt: string | null;
  completedAt: string | null;
  taskId: string | null;
  task: { id: string; title: string; project: { id: string; name: string; color: string } } | null;
};

export const sessionsApi = {
  getActive: () => api.get<Session | null>('/sessions/active'),
  start: (type: SessionType, taskId?: string) =>
    api.post<Session>('/sessions/start', { type, taskId }),
  pause: (id: string) => api.post<Session>(`/sessions/${id}/pause`),
  resume: (id: string) => api.post<Session>(`/sessions/${id}/resume`),
  complete: (id: string) => api.post<Session>(`/sessions/${id}/complete`),
  cancel: (id: string) => api.post<Session>(`/sessions/${id}/cancel`),
};
