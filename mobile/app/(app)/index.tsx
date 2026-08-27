import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CircularTimer } from '../../src/components/CircularTimer';
import { SessionTypeTabs } from '../../src/components/SessionTypeTabs';
import { TaskPickerSheet } from '../../src/components/TaskPickerSheet';
import { sessionsApi, Session, SessionType } from '../../src/api/sessions';
import { Task } from '../../src/api/tasks';
import { Project } from '../../src/api/projects';
import { colors } from '../../src/theme/colors';

const SESSION_LABELS: Record<SessionType, string> = {
  FOCUS: 'FOCO',
  SHORT_BREAK: 'PAUSA',
  LONG_BREAK: 'PAUSA LONGA',
};

const DEFAULT_DURATIONS: Record<SessionType, number> = {
  FOCUS: 1500,
  SHORT_BREAK: 300,
  LONG_BREAK: 900,
};

export default function TimerScreen() {
  const qc = useQueryClient();
  const [sessionType, setSessionType] = useState<SessionType>('FOCUS');
  const [pickerVisible, setPickerVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [localRemaining, setLocalRemaining] = useState<number | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: session, isLoading } = useQuery<Session | null>({
    queryKey: ['session', 'active'],
    queryFn: () => sessionsApi.getActive().then((r) => r.data),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });

  // Sincroniza o timer local com o servidor
  useEffect(() => {
    if (!session) { setLocalRemaining(null); clearTick(); return; }
    setLocalRemaining(session.remainingSeconds);
    if (session.status === 'RUNNING') startTick();
    else clearTick();
  }, [session]);

  function startTick() {
    clearTick();
    tickRef.current = setInterval(() => {
      setLocalRemaining((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
  }

  function clearTick() {
    if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null; }
  }

  useEffect(() => () => clearTick(), []);

  const accentColor = selectedProject?.color ?? session?.task?.project?.color ?? colors.primary;
  const isRunning = session?.status === 'RUNNING';
  const isPaused = session?.status === 'PAUSED';
  const hasActive = !!session && (isRunning || isPaused);

  const duration = session?.durationSeconds ?? DEFAULT_DURATIONS[sessionType];
  const remaining = localRemaining ?? duration;

  const startMut = useMutation({
    mutationFn: () => sessionsApi.start(sessionType, selectedTask?.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
    onError: (e: any) => Alert.alert('Erro', e?.response?.data?.message ?? 'Erro ao iniciar sessão'),
  });
  const pauseMut = useMutation({
    mutationFn: () => sessionsApi.pause(session!.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });
  const resumeMut = useMutation({
    mutationFn: () => sessionsApi.resume(session!.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });
  const cancelMut = useMutation({
    mutationFn: () => sessionsApi.cancel(session!.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['session'] }); setSelectedTask(null); setSelectedProject(null); },
  });
  const restartMut = useMutation({
    mutationFn: async () => {
      if (session) await sessionsApi.cancel(session.id);
      return sessionsApi.start(sessionType, selectedTask?.id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });

  const isBusy = startMut.isPending || pauseMut.isPending || resumeMut.isPending || cancelMut.isPending || restartMut.isPending;

  const handleMainAction = () => {
    if (!hasActive) startMut.mutate();
    else if (isRunning) pauseMut.mutate();
    else resumeMut.mutate();
  };

  const mainLabel = !hasActive ? 'Iniciar' : isRunning ? 'Pausar' : 'Retomar';
  const mainIcon = !hasActive ? 'play' : isRunning ? 'pause' : 'play';

  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <View style={s.brand}>
          <Text style={s.brandIcon}>🍅</Text>
          <Text style={s.brandName}>FocusFlow</Text>
        </View>
      </View>

      {/* Task selector — destacado */}
      <TouchableOpacity style={s.taskSelector} onPress={() => setPickerVisible(true)} disabled={hasActive}>
        <Ionicons name="checkmark-circle-outline" size={20} color={accentColor} />
        <View style={s.taskSelectorText}>
          {selectedTask ? (
            <>
              <Text style={[s.taskSelectorLabel, { color: accentColor }]} numberOfLines={1}>{selectedTask.title}</Text>
              <Text style={s.taskSelectorSub}>{selectedProject?.name}</Text>
            </>
          ) : (
            <Text style={s.taskSelectorPlaceholder}>Selecionar task</Text>
          )}
        </View>
        {!hasActive && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
      </TouchableOpacity>

      {/* Session type tabs */}
      <View style={s.tabs}>
        <SessionTypeTabs active={sessionType} onChange={setSessionType} disabled={hasActive} />
      </View>

      {/* Circular timer */}
      <View style={s.timerContainer}>
        {isLoading ? (
          <ActivityIndicator color={accentColor} size="large" />
        ) : (
          <CircularTimer
            remaining={remaining}
            duration={duration}
            sessionLabel={SESSION_LABELS[session?.type ?? sessionType]}
            accentColor={accentColor}
            size={260}
          />
        )}
      </View>

      {/* Dots */}
      <View style={s.dots}>
        {(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'] as SessionType[]).map((t) => (
          <View key={t} style={[s.dot, (session?.type ?? sessionType) === t && { backgroundColor: accentColor }]} />
        ))}
      </View>

      {/* Action buttons */}
      <View style={s.actions}>
        <TouchableOpacity
          style={[s.mainBtn, { backgroundColor: accentColor }]}
          onPress={handleMainAction}
          disabled={isBusy}
        >
          {isBusy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name={mainIcon} size={18} color="#fff" />
              <Text style={s.mainBtnText}>{mainLabel}</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={s.secondaryRow}>
          <TouchableOpacity style={s.secondaryBtn} onPress={() => restartMut.mutate()} disabled={isBusy}>
            <Ionicons name="refresh-outline" size={16} color={colors.text} />
            <Text style={s.secondaryBtnText}>Reiniciar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondaryBtn} onPress={() => cancelMut.mutate()} disabled={isBusy || !hasActive}>
            <Ionicons name="stop-outline" size={16} color={hasActive ? colors.primary : colors.textMuted} />
            <Text style={[s.secondaryBtnText, !hasActive && { color: colors.textMuted }]}>Parar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TaskPickerSheet
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={(task, project) => { setSelectedTask(task); setSelectedProject(project); }}
        selectedTaskId={selectedTask?.id}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIcon: { fontSize: 22 },
  brandName: { fontSize: 18, fontWeight: '700', color: colors.text },
  taskSelector: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
  },
  taskSelectorText: { flex: 1 },
  taskSelectorLabel: { fontSize: 15, fontWeight: '600' },
  taskSelectorSub: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  taskSelectorPlaceholder: { fontSize: 15, color: colors.textMuted, fontWeight: '500' },
  tabs: { paddingHorizontal: 20, marginBottom: 32 },
  timerContainer: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 32 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  actions: { paddingHorizontal: 20, paddingBottom: 24 },
  mainBtn: {
    borderRadius: 16,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  mainBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondaryRow: { flexDirection: 'row', gap: 12 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { color: colors.text, fontSize: 14, fontWeight: '600' },
});
