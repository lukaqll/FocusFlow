import { api } from './client';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ accessToken: string }>('/auth/login', { email, password }),

  register: (name: string, email: string, password: string, passwordConfirmation: string) =>
    api.post<{ accessToken: string }>('/auth/register', { name, email, password, passwordConfirmation }),

  googleAuthUrl: `${BASE_URL}/auth/google`,
};
