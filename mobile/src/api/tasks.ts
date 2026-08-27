import { api } from './client';

export type Task = {
  id: string;
  title: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  estimatedPomodoros: number;
  completedPomodoros: number;
  projectId: string;
  createdAt: string;
};

export const tasksApi = {
  listByProject: (projectId: string) =>
    api.get<Task[]>(`/projects/${projectId}/tasks`),
  create: (data: { title: string; projectId: string; estimatedPomodoros?: number }) =>
    api.post<Task>('/tasks', data),
  update: (id: string, data: Partial<{ title: string; status: Task['status']; estimatedPomodoros: number }>) =>
    api.patch<Task>(`/tasks/${id}`, data),
  remove: (id: string) => api.delete(`/tasks/${id}`),
};
