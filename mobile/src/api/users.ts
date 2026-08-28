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
  autoMode: boolean;
};

export const usersApi = {
  getMe: () => api.get<User>('/users/me'),
  updateMe: (data: Partial<Pick<User, 'name' | 'focusDuration' | 'shortBreakDuration' | 'longBreakDuration' | 'longBreakInterval' | 'autoMode'>>) =>
    api.patch<User>('/users/me', data),
  changePassword: (data: { currentPassword: string; newPassword: string; newPasswordConfirmation: string }) =>
    api.patch('/users/me/password', data),
  getAvatarUploadUrl: (contentType: string) =>
    api.post<{ uploadUrl: string; avatarUrl: string }>('/users/me/avatar', { contentType }),
};
