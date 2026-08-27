import { api } from './client';

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ accessToken: string }>('/auth/login', { email, password }),

  register: (name: string, email: string, password: string, passwordConfirmation: string) =>
    api.post<{ accessToken: string }>('/auth/register', { name, email, password, passwordConfirmation }),
};
