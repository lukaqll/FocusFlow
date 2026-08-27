import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, User } from '../../src/api/users';
import { useAuthStore } from '../../src/store/auth';
import { colors } from '../../src/theme/colors';

function secondsToMinutes(s: number) { return Math.round(s / 60); }
function minutesToSeconds(m: number) { return m * 60; }

type SliderConfig = {
  label: string;
  color: string;
  field: keyof Pick<User, 'focusDuration' | 'shortBreakDuration' | 'longBreakDuration'>;
  min: number;
  max: number;
};

const SLIDERS: SliderConfig[] = [
  { label: 'Pomodoro', color: colors.primary, field: 'focusDuration', min: 1, max: 60 },
  { label: 'Pausa', color: '#2196f3', field: 'shortBreakDuration', min: 1, max: 30 },
  { label: 'Pausa Longa', color: '#9c27b0', field: 'longBreakDuration', min: 5, max: 60 },
];

export default function ConfigScreen() {
  const { logout } = useAuthStore();
  const qc = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => usersApi.getMe().then((r) => r.data),
  });

  const [durations, setDurations] = useState({
    focusDuration: 1500,
    shortBreakDuration: 300,
    longBreakDuration: 900,
  });

  useEffect(() => {
    if (user) setDurations({ focusDuration: user.focusDuration, shortBreakDuration: user.shortBreakDuration, longBreakDuration: user.longBreakDuration });
  }, [user]);

  const updateMut = useMutation({
    mutationFn: (data: Partial<User>) => usersApi.updateMe(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });

  const handleSlidingComplete = (field: SliderConfig['field'], minutes: number) => {
    const seconds = minutesToSeconds(minutes);
    setDurations((prev) => ({ ...prev, [field]: seconds }));
    updateMut.mutate({ [field]: seconds });
  };

  const handleLogout = () => {
    Alert.alert('Sair', 'Deseja encerrar a sessão?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: logout },
    ]);
  };

  const initials = user?.name?.charAt(0).toUpperCase() ?? '?';

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.pageTitle}>Configurações</Text>

        {isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
        ) : (
          <>
            {/* Profile card */}
            <View style={s.profileCard}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{initials}</Text>
              </View>
              <View>
                <Text style={s.profileName}>{user?.name}</Text>
                <Text style={s.profileEmail}>{user?.email}</Text>
              </View>
            </View>

            {/* Sliders */}
            <Text style={s.sectionLabel}>DURAÇÃO DOS CICLOS</Text>
            {SLIDERS.map((cfg) => {
              const minutes = secondsToMinutes(durations[cfg.field]);
              return (
                <View key={cfg.field} style={s.sliderCard}>
                  <View style={s.sliderHeader}>
                    <View style={s.sliderLabelRow}>
                      <View style={[s.sliderDot, { backgroundColor: cfg.color }]} />
                      <Text style={s.sliderLabel}>{cfg.label}</Text>
                    </View>
                    <Text style={[s.sliderValue, { color: cfg.color }]}>{minutes}min</Text>
                  </View>
                  <View style={s.sliderRow}>
                    <Text style={s.sliderLimit}>{cfg.min}m</Text>
                    <Slider
                      style={s.slider}
                      minimumValue={cfg.min}
                      maximumValue={cfg.max}
                      step={1}
                      value={minutes}
                      minimumTrackTintColor={cfg.color}
                      maximumTrackTintColor={colors.border}
                      thumbTintColor={cfg.color}
                      onValueChange={(v) => setDurations((prev) => ({ ...prev, [cfg.field]: minutesToSeconds(v) }))}
                      onSlidingComplete={(v) => handleSlidingComplete(cfg.field, v)}
                    />
                    <Text style={s.sliderLimit}>{cfg.max}m</Text>
                  </View>
                </View>
              );
            })}
          </>
        )}

        {/* Logout */}
        <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color={colors.primary} />
          <Text style={s.logoutText}>Sair da conta</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  pageTitle: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 20 },
  profileCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 28 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary + '33', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 20, fontWeight: '700', color: colors.primary },
  profileName: { fontSize: 16, fontWeight: '600', color: colors.text },
  profileEmail: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, marginBottom: 12 },
  sliderCard: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 12 },
  sliderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sliderLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sliderDot: { width: 8, height: 8, borderRadius: 4 },
  sliderLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  sliderValue: { fontSize: 18, fontWeight: '700' },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slider: { flex: 1 },
  sliderLimit: { fontSize: 11, color: colors.textMuted },
  logoutBtn: { backgroundColor: colors.surface, borderRadius: 14, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24, borderWidth: 1, borderColor: colors.primary + '44' },
  logoutText: { color: colors.primary, fontSize: 15, fontWeight: '600' },
});
