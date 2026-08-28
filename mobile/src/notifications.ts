import { Platform } from 'react-native';
import { SessionType } from './api/sessions';

// expo-notifications foi removido do Expo Go no SDK 53+.
// O require com try-catch evita o crash no Expo Go mantendo a funcionalidade em builds de dev/prod.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let Notifications: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Notifications = require('expo-notifications');
} catch {
  // Expo Go — notificações desabilitadas
}

export function initNotifications(): void {
  if (!Notifications) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('pomodoro', {
      name: 'FocusFlow',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Notifications) return false;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

let scheduledId: string | null = null;
let scheduledForSessionId: string | null = null;

export async function scheduleSessionEndNotification(
  sessionId: string,
  remainingSeconds: number,
  completedType: SessionType,
  nextType: SessionType,
): Promise<void> {
  if (!Notifications) return;

  // Só cancela a notificação anterior se for para a MESMA sessão
  // (ex: remount do componente). Se for nova sessão, a notificação anterior
  // ainda não disparou e não deve ser cancelada.
  if (scheduledForSessionId === sessionId) {
    await cancelSessionNotification();
  }

  const titles: Record<SessionType, string> = {
    FOCUS: '🍅 Sessão de foco concluída!',
    SHORT_BREAK: '⏰ Pausa terminada!',
    LONG_BREAK: '⏰ Pausa longa terminada!',
  };
  const bodies: Record<SessionType, string> = {
    FOCUS: nextType === 'LONG_BREAK' ? 'Hora da pausa longa! Você merece.' : 'Hora de descansar um pouco.',
    SHORT_BREAK: 'Bora focar! 💪',
    LONG_BREAK: 'Descansado? Hora de focar novamente!',
  };

  const seconds = Math.round(remainingSeconds);

  const newId = await Notifications.scheduleNotificationAsync({
    content: {
      title: titles[completedType],
      body: bodies[completedType],
      channelId: 'pomodoro',
    },
    trigger: seconds > 0
      ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds }
      : null,
  });

  scheduledId = newId;
  scheduledForSessionId = sessionId;
}

export async function cancelSessionNotification(): Promise<void> {
  if (!Notifications || !scheduledId) return;
  await Notifications.cancelScheduledNotificationAsync(scheduledId).catch(() => {});
  scheduledId = null;
  scheduledForSessionId = null;
}
