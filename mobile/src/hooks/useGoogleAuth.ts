import { useEffect, useState } from 'react';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { api } from '../api/client';
import { useAuthStore } from '../store/auth';

WebBrowser.maybeCompleteAuthSession();

const ANDROID_CLIENT_ID = '1059426649424-pivr85vas6dcfice3qjau9jeeqb8rtej.apps.googleusercontent.com';
const WEB_CLIENT_ID = '1059426649424-36vr5j22077h7o65v0nr4ajkbevjrpd7.apps.googleusercontent.com';

export function useGoogleAuth() {
  const [loading, setLoading] = useState(false);
  const { setToken } = useAuthStore();

  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: ANDROID_CLIENT_ID,
    webClientId: WEB_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type !== 'success') return;

    const idToken = response.authentication?.idToken;
    if (!idToken) return;

    setLoading(true);
    api.post<{ accessToken: string }>('/auth/google/token', { idToken })
      .then(({ data }) => setToken(data.accessToken))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [response]);

  return {
    signInWithGoogle: () => promptAsync(),
    loading: loading || !request,
  };
}
