import { api } from './client';

export type Project = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  createdAt: string;
  _count?: { tasks: number };
};

export const projectsApi = {
  list: () => api.get<Project[]>('/projects'),
  get: (id: string) => api.get<Project>(`/projects/${id}`),
  create: (data: { name: string; description?: string; color?: string }) =>
    api.post<Project>('/projects', data),
  update: (id: string, data: { name?: string; description?: string; color?: string }) =>
    api.patch<Project>(`/projects/${id}`, data),
  remove: (id: string) => api.delete(`/projects/${id}`),
};
