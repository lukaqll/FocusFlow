import { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '../src/store/auth';
import { colors } from '../src/theme/colors';
import { initNotifications } from '../src/notifications';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function AuthGate() {
  const { token, isLoading, loadToken } = useAuthStore();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => { loadToken(); }, []);

  useEffect(() => {
    if (isLoading) return;
    const inAuth = segments[0] === '(auth)';
    if (!token && !inAuth) {
      queryClient.clear();
      router.replace('/(auth)');
    }
    if (token && inAuth) router.replace('/(app)');
  }, [token, isLoading, segments]);

  return <Slot />;
}

export default function RootLayout() {
  useEffect(() => { initNotifications(); }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" backgroundColor={colors.bg} />
        <AuthGate />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
