import { api } from './client';

export type User = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  focusDuration: number;
  shortBreakDuration: number;
  longBreakDuration: number;
  longBreakInterval: number;
};

export const usersApi = {
  getMe: () => api.get<User>('/users/me'),
  updateMe: (data: Partial<Pick<User, 'name' | 'focusDuration' | 'shortBreakDuration' | 'longBreakDuration' | 'longBreakInterval'>>) =>
    api.patch<User>('/users/me', data),
};
