import { useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { authApi } from '../api/auth';
import { useAuthStore } from '../store/auth';

export function useGoogleAuth() {
  const [loading, setLoading] = useState(false);
  const { setToken } = useAuthStore();

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(
        authApi.googleAuthUrl,
        'focusflow://auth',
      );

      if (result.type === 'success') {
        const url = new URL(result.url);
        const token = url.searchParams.get('token');
        const error = url.searchParams.get('error');

        if (token) {
          await setToken(token);
        } else if (error) {
          throw new Error('Falha no login com Google');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return { signInWithGoogle, loading };
}
