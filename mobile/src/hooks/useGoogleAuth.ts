import { useState } from 'react';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { api } from '../api/client';
import { useAuthStore } from '../store/auth';

GoogleSignin.configure({
  webClientId: '1059426649424-36vr5j22077h7o65v0nr4ajkbevjrpd7.apps.googleusercontent.com',
  offlineAccess: false,
});

export function useGoogleAuth() {
  const [loading, setLoading] = useState(false);
  const { setToken } = useAuthStore();

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken;
      if (!idToken) throw new Error('ID token ausente');

      const { data } = await api.post<{ accessToken: string }>('/auth/google/token', { idToken });
      await setToken(data.accessToken);
    } catch (e: any) {
      if (e.code !== statusCodes.SIGN_IN_CANCELLED) {
        console.error('Google Sign-In error:', e);
      }
    } finally {
      setLoading(false);
    }
  };

  return { signInWithGoogle, loading };
}
