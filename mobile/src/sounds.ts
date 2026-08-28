import { Vibration } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createAudioPlayer, setIsAudioActiveAsync } from 'expo-audio';
import { SessionType } from './api/sessions';

const MUTE_KEY = 'sounds_muted';
let muted = false;

export async function loadMutePreference(): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(MUTE_KEY);
    muted = value === 'true';
  } catch {
    muted = false;
  }
  return muted;
}

export function isMuted(): boolean { return muted; }

export async function setMuted(value: boolean): Promise<void> {
  muted = value;
  try { await SecureStore.setItemAsync(MUTE_KEY, String(value)); } catch {}
}

const VIBRATIONS: Record<SessionType, number[]> = {
  FOCUS: [0, 150, 80, 150],
  SHORT_BREAK: [0, 400],
  LONG_BREAK: [0, 400, 150, 400],
};

let audioActive = false;

// completedType: tipo da sessão que acabou
// FOCUS terminou → toca áudio de descanso; pausa terminou → toca áudio de foco
export async function playSessionEndSound(completedType: SessionType): Promise<void> {
  if (muted) return;
  try {
    if (!audioActive) {
      await setIsAudioActiveAsync(true);
      audioActive = true;
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const source = completedType === 'FOCUS'
      ? require('../assets/audios/descansarnequeocaranaoedeferro.mp3')
      : require('../assets/audios/nao-tem-trabalho-ruim-senhora.mp3');

    const player = createAudioPlayer(source);
    player.play();
    player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) player.remove();
    });

    Vibration.vibrate(VIBRATIONS[completedType]);
  } catch {
    Vibration.vibrate(VIBRATIONS[completedType]);
  }
}
