import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, Image, AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CircularTimer } from '../../src/components/CircularTimer';
import { TaskPickerSheet } from '../../src/components/TaskPickerSheet';
import { sessionsApi, ActiveSessionResponse, Session, SessionType } from '../../src/api/sessions';
import { tasksApi, Task } from '../../src/api/tasks';
import { Project } from '../../src/api/projects';
import { usersApi } from '../../src/api/users';
import { colors } from '../../src/theme/colors';
import {
  scheduleSessionEndNotification,
  cancelSessionNotification,
} from '../../src/notifications';
import { playSessionEndSound, loadMutePreference, isMuted, setMuted } from '../../src/sounds';

const SESSION_LABELS: Record<SessionType, string> = {
  FOCUS: 'FOCO',
  SHORT_BREAK: 'PAUSA',
  LONG_BREAK: 'PAUSA LONGA',
};

const SESSION_MESSAGES: Record<SessionType, { idle: string; running: string; paused: string }> = {
  FOCUS: {
    idle: 'Pronto para focar?',
    running: 'Hora do trampo. Foco total! 💪',
    paused: 'Foco pausado. Bora retomar?',
  },
  SHORT_BREAK: {
    idle: 'Hora de uma pausa rápida.',
    running: 'Descanse um pouco. Você merece ☕',
    paused: 'Pausa pausada... que irônico.',
  },
  LONG_BREAK: {
    idle: 'Pausa longa chegando!',
    running: 'Ciclo completo! Relaxa bastante 🎉',
    paused: 'Pausa longa pausada. Sem pressa.',
  },
};

export default function TimerScreen() {
  const qc = useQueryClient();
  const [sessionType, setSessionType] = useState<SessionType>('FOCUS');
  const [pickerVisible, setPickerVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [localRemaining, setLocalRemaining] = useState<number | null>(null);
  const [cycleCount, setCycleCount] = useState(0);
  const cycleInitialized = useRef(false);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevSessionRef = useRef<Session | null | undefined>(undefined);
  const completionHandledRef = useRef<string | null>(null);
  const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedTaskRef = useRef<Task | null>(null);
  selectedTaskRef.current = selectedTask;
  const [autoMode, setAutoMode] = useState(true);
  const [mute, setMuteState] = useState(false);

  useEffect(() => {
    loadMutePreference().then(setMuteState);
  }, []);

  const { data: user } = useQuery({
    queryKey: ['me'],
    queryFn: () => usersApi.getMe().then((r) => r.data),
  });

  const longBreakInterval = user?.longBreakInterval ?? 4;

  useEffect(() => {
    if (user?.autoMode !== undefined) setAutoMode(user.autoMode);
  }, [user?.autoMode]);

  const userDurations: Record<SessionType, number> = {
    FOCUS: user?.focusDuration ?? 1500,
    SHORT_BREAK: user?.shortBreakDuration ?? 300,
    LONG_BREAK: user?.longBreakDuration ?? 900,
  };

  const { data: activeData, isLoading } = useQuery<ActiveSessionResponse>({
    queryKey: ['session', 'active'],
    queryFn: () => sessionsApi.getActive().then((r) => r.data),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });

  const session = activeData?.session ?? null;

  // Inicializa cycleCount do servidor na primeira carga (restaura posição após reinício do app)
  useEffect(() => {
    if (!cycleInitialized.current && activeData !== undefined) {
      setCycleCount(activeData.cycleCount);
      cycleInitialized.current = true;
    }
  }, [activeData]);

  // ref para AppState listener (acesso à sessão/ciclo atuais sem re-registrar listener)
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const cycleCountRef = useRef(cycleCount);
  cycleCountRef.current = cycleCount;
  const longBreakIntervalRef = useRef(longBreakInterval);
  longBreakIntervalRef.current = longBreakInterval;

  // Reagenda notificação ao app voltar ao foreground (resolve edge cases de background)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const s = sessionRef.current;
      if (!s || s.status !== 'RUNNING' || s.remainingSeconds <= 0) return;
      const lbi = longBreakIntervalRef.current;
      const cc = cycleCountRef.current;
      const nextType: SessionType = s.type === 'FOCUS'
        ? ((cc + 1) % lbi === 0 ? 'LONG_BREAK' : 'SHORT_BREAK')
        : 'FOCUS';
      scheduleSessionEndNotification(s.id, s.remainingSeconds, s.type, nextType);
    });
    return () => sub.remove();
  }, []);

  // Sincroniza o timer local com o servidor
  useEffect(() => {
    if (!session) { setLocalRemaining(null); clearTick(); return; }
    setLocalRemaining(session.remainingSeconds);
    if (session.status === 'RUNNING') {
      startTick();
      const nextType: SessionType = session.type === 'FOCUS'
        ? ((cycleCount + 1) % longBreakInterval === 0 ? 'LONG_BREAK' : 'SHORT_BREAK')
        : 'FOCUS';
      scheduleSessionEndNotification(session.id, session.remainingSeconds, session.type, nextType);
    } else {
      clearTick();
    }
  }, [session?.id, session?.status]);

  // Caminho principal: contador local chega a zero com sessão RUNNING → transição imediata
  useEffect(() => {
    if (localRemaining !== 0 || session?.status !== 'RUNNING') return;

    const sessionId = session.id;
    if (completionHandledRef.current === sessionId) return;
    completionHandledRef.current = sessionId;

    clearTick();
    playSessionEndSound(session.type);
    qc.refetchQueries({ queryKey: ['session', 'active'] });
    clearTransition();

    if (session.type === 'FOCUS') {
      const newCount = cycleCount + 1;
      setCycleCount(newCount);
      const nextType = newCount % longBreakInterval === 0 ? 'LONG_BREAK' : 'SHORT_BREAK';
      transitionTimeoutRef.current = setTimeout(() => setSessionType(nextType), 2000);
    } else {
      if (session.type === 'LONG_BREAK') {
        setCycleCount(0);
        const doFocusTransition = () => {
          transitionTimeoutRef.current = setTimeout(() => setSessionType('FOCUS'), 2000);
        };
        const task = selectedTaskRef.current;
        if (task) {
          Alert.alert(
            'Ciclo concluído! 🎉',
            `Quer marcar a task "${task.title}" como concluída?`,
            [
              { text: 'Continuar sem concluir', onPress: doFocusTransition },
              {
                text: 'Concluir task',
                onPress: async () => {
                  try {
                    await tasksApi.update(task.id, { status: 'COMPLETED' });
                    qc.invalidateQueries({ queryKey: ['tasks'] });
                    qc.invalidateQueries({ queryKey: ['allTasks'] });
                  } catch {}
                  setSelectedTask(null);
                  setSelectedProject(null);
                  doFocusTransition();
                },
              },
            ]
          );
        } else {
          doFocusTransition();
        }
      } else {
        transitionTimeoutRef.current = setTimeout(() => setSessionType('FOCUS'), 2000);
      }
    }
  }, [localRemaining]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Fallback: sessão mudou no servidor sem o contador local chegar a zero
  // (app voltou do background com sessão já concluída)
  useEffect(() => {
    const prev = prevSessionRef.current;
    const prevWasActive = prev !== null && prev !== undefined &&
      (prev.status === 'RUNNING' || prev.status === 'PAUSED');
    const nowCompletedOrGone = session === null || session?.status === 'COMPLETED';

    if (prevWasActive && nowCompletedOrGone) {
      const sessionId = (prev as Session).id;
      if (completionHandledRef.current !== sessionId) {
        completionHandledRef.current = sessionId;
        clearTransition();
        playSessionEndSound((prev as Session).type);
        if ((prev as Session).type === 'FOCUS') {
          const newCount = cycleCount + 1;
          setCycleCount(newCount);
          const nextType = newCount % longBreakInterval === 0 ? 'LONG_BREAK' : 'SHORT_BREAK';
          transitionTimeoutRef.current = setTimeout(() => setSessionType(nextType), 2000);
        } else {
          if ((prev as Session).type === 'LONG_BREAK') {
            setCycleCount(0);
            const doFocusTransition = () => {
              transitionTimeoutRef.current = setTimeout(() => setSessionType('FOCUS'), 2000);
            };
            const task = selectedTaskRef.current;
            if (task) {
              Alert.alert(
                'Ciclo concluído! 🎉',
                `Quer marcar a task "${task.title}" como concluída?`,
                [
                  { text: 'Continuar sem concluir', onPress: doFocusTransition },
                  {
                    text: 'Concluir task',
                    onPress: async () => {
                      try {
                        await tasksApi.update(task.id, { status: 'COMPLETED' });
                        qc.invalidateQueries({ queryKey: ['tasks'] });
                        qc.invalidateQueries({ queryKey: ['allTasks'] });
                      } catch {}
                      setSelectedTask(null);
                      setSelectedProject(null);
                      doFocusTransition();
                    },
                  },
                ]
              );
            } else {
              doFocusTransition();
            }
          } else {
            transitionTimeoutRef.current = setTimeout(() => setSessionType('FOCUS'), 2000);
          }
        }
      }
    }

    prevSessionRef.current = session ?? null;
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

  function clearTransition() {
    if (transitionTimeoutRef.current) { clearTimeout(transitionTimeoutRef.current); transitionTimeoutRef.current = null; }
  }

  useEffect(() => () => { clearTick(); clearTransition(); }, []);

  const accentColor = selectedProject?.color ?? session?.task?.project?.color ?? colors.primary;
  const isRunning = session?.status === 'RUNNING';
  const isPaused = session?.status === 'PAUSED';
  const hasActive = !!session && (isRunning || isPaused);

  const duration = session?.durationSeconds ?? userDurations[sessionType];
  const remaining = localRemaining ?? duration;
  const cyclePosition = cycleCount % longBreakInterval;

  const startMut = useMutation({
    mutationFn: () => sessionsApi.start(sessionType, selectedTask?.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
    onError: (e: any) => Alert.alert('Erro', e?.response?.data?.message ?? 'Erro ao iniciar sessão'),
  });

  const pauseMut = useMutation({
    mutationFn: () => sessionsApi.pause(session!.id),
    onSuccess: () => {
      cancelSessionNotification();
      qc.invalidateQueries({ queryKey: ['session'] });
    },
  });

  const resumeMut = useMutation({
    mutationFn: () => sessionsApi.resume(session!.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });

  // Parar: encerra sessão + reinicia ciclo do zero
  const cancelMut = useMutation({
    mutationFn: () => {
      completionHandledRef.current = session!.id;
      return Promise.all([sessionsApi.cancel(session!.id), sessionsApi.resetCycle()]);
    },
    onSuccess: () => {
      clearTransition();
      cancelSessionNotification();
      qc.invalidateQueries({ queryKey: ['session'] });
      setSelectedTask(null);
      setSelectedProject(null);
      setCycleCount(0);
      setSessionType('FOCUS');
    },
  });

  // Reiniciar: cancela sessão atual sem iniciar nova (zera a contagem)
  const restartMut = useMutation({
    mutationFn: () => {
      completionHandledRef.current = session!.id;
      return sessionsApi.cancel(session!.id);
    },
    onSuccess: () => {
      clearTransition();
      cancelSessionNotification();
      qc.invalidateQueries({ queryKey: ['session'] });
    },
    onError: (e: any) => Alert.alert('Erro', e?.response?.data?.message ?? 'Erro ao reiniciar'),
  });

  const isBusy = startMut.isPending || pauseMut.isPending || resumeMut.isPending ||
    cancelMut.isPending || restartMut.isPending;

  const handleMainAction = () => {
    if (!hasActive) startMut.mutate();
    else if (isRunning) pauseMut.mutate();
    else resumeMut.mutate();
  };

  const handleStop = () => {
    if (!hasActive) {
      Alert.alert(
        'Reiniciar ciclo',
        'O progresso do ciclo atual será reiniciado do zero.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Reiniciar', style: 'destructive', onPress: () => { sessionsApi.resetCycle(); setCycleCount(0); setSessionType('FOCUS'); } },
        ]
      );
      return;
    }
    Alert.alert(
      'Parar Pomodoro',
      'A sessão atual será encerrada e o ciclo reiniciado do zero.\n\nUse "Reiniciar" se quiser recomeçar só a contagem desta sessão.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Parar', style: 'destructive', onPress: () => cancelMut.mutate() },
      ]
    );
  };

  const handleRestart = () => {
    Alert.alert(
      'Reiniciar sessão',
      'A contagem será zerada e a sessão encerrada. Para recomeçar, toque em Iniciar.\n\nO ciclo e a tarefa selecionada são mantidos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Reiniciar', style: 'destructive', onPress: () => restartMut.mutate() },
      ]
    );
  };

  const handleToggleAuto = () => {
    const next = !autoMode;
    setAutoMode(next);
    usersApi.updateMe({ autoMode: next }).catch(() => setAutoMode(!next));
  };

  const mainLabel = !hasActive ? 'Iniciar' : isRunning ? 'Pausar' : 'Retomar';
  const mainIcon: any = !hasActive ? 'play' : isRunning ? 'pause' : 'play';
  const activeSessionType = session?.type ?? sessionType;

  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <View style={s.brand}>
          <Image source={require('../../assets/logo.png')} style={s.brandIcon} resizeMode="contain" />
          <Text style={s.brandName}>FocusFlow</Text>
        </View>
        <View style={{display: 'flex', flexDirection: 'row', gap: 3}}>
          <TouchableOpacity
            style={[s.autoBtn, autoMode && { backgroundColor: accentColor, borderColor: accentColor }]}
            onPress={handleToggleAuto}
            disabled={hasActive}
          >
            <Ionicons name="infinite-outline" size={14} color={autoMode ? '#fff' : colors.textMuted} />
            <Text style={[s.autoBtnText, autoMode && s.autoBtnTextOn]}>Auto</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.muteBtn}
            onPress={() => { const next = !mute; setMuteState(next); setMuted(next); }}
          >
            <Ionicons
              name={mute ? 'volume-mute-outline' : 'volume-high-outline'}
              size={20}
              color={mute ? colors.textMuted : colors.text}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Task selector */}
      <TouchableOpacity style={s.taskSelector} onPress={() => setPickerVisible(true)} disabled={hasActive}>
        <Ionicons name="checkmark-circle-outline" size={20} color={accentColor} />
        <View style={s.taskSelectorText}>
          {(selectedTask ?? session?.task) ? (
            <>
              <Text style={[s.taskSelectorLabel, { color: accentColor }]} numberOfLines={1}>
                {(selectedTask ?? session?.task)!.title}
              </Text>
              <Text style={s.taskSelectorSub}>{(selectedProject ?? session?.task?.project)?.name}</Text>
            </>
          ) : (
            <Text style={s.taskSelectorPlaceholder}>Selecionar task</Text>
          )}
        </View>
        {!hasActive && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
      </TouchableOpacity>

      {/* Modo atual */}
      <View style={s.modeLabel}>
        <Text style={[s.modeLabelText, { color: accentColor }]}>
          {SESSION_MESSAGES[activeSessionType][
            !hasActive ? 'idle' : isRunning ? 'running' : 'paused'
          ]}
        </Text>
      </View>

      {/* Circular timer */}
      <View style={s.timerContainer}>
        {isLoading ? (
          <ActivityIndicator color={accentColor} size="large" />
        ) : (
          <CircularTimer
            remaining={remaining}
            duration={duration}
            sessionLabel={SESSION_LABELS[activeSessionType]}
            accentColor={accentColor}
            size={260}
          />
        )}
      </View>

      {/* Dots de progresso do ciclo */}
      <View style={s.dots}>
        {Array.from({ length: longBreakInterval }).map((_, i) => {
          const isCompleted = i < cyclePosition;
          const isCurrent = i === cyclePosition && activeSessionType === 'FOCUS';
          return (
            <View
              key={i}
              style={[
                s.dot,
                isCompleted && { backgroundColor: accentColor },
                isCurrent && { backgroundColor: accentColor, opacity: 0.5 },
              ]}
            />
          );
        })}
      </View>

      {/* Action buttons */}
      <View style={s.actions}>
        <TouchableOpacity
          style={[s.mainBtn, { backgroundColor: accentColor }]}
          onPress={handleMainAction}
          disabled={isBusy}
        >
          {isBusy && !isRunning && !isPaused ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name={mainIcon} size={18} color="#fff" />
              <Text style={s.mainBtnText}>{mainLabel}</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={s.secondaryRow}>
          <TouchableOpacity style={s.secondaryBtn} onPress={handleRestart} disabled={isBusy || !hasActive}>
            <Ionicons name="refresh" size={16} color={hasActive ? colors.text : colors.textMuted} />
            <Text style={[s.secondaryBtnText, !hasActive && { color: colors.textMuted }]}>Reiniciar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondaryBtn} onPress={handleStop} disabled={isBusy}>
            <Ionicons name="stop" size={16} color={colors.primary} />
            <Text style={s.secondaryBtnText}>Parar</Text>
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
  brandIcon: { width: 28, height: 28 },
  brandName: { fontSize: 18, fontWeight: '700', color: colors.text },
  autoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: colors.border,
  },
  autoBtnText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  autoBtnTextOn: { color: '#fff' },
  muteBtn: { padding: 6 },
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
  modeLabel: { paddingHorizontal: 20, marginBottom: 28, alignItems: 'center' },
  modeLabelText: { fontSize: 15, fontWeight: '500', textAlign: 'center' },
  timerContainer: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 32 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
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
