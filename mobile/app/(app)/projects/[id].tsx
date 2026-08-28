import { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppInput } from '../../../src/components/ui/AppInput';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectsApi } from '../../../src/api/projects';
import { tasksApi, Task } from '../../../src/api/tasks';
import { colors } from '../../../src/theme/colors';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const editInputRef = useRef<TextInput>(null);

  const { data: project, isLoading: loadingProject } = useQuery({
    queryKey: ['project', id],
    queryFn: () => projectsApi.get(id).then((r) => r.data),
  });

  const { data: tasks = [], isLoading: loadingTasks } = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => tasksApi.listByProject(id).then((r) => r.data),
  });

  const createMut = useMutation({
    mutationFn: () => tasksApi.create({ title: newTaskTitle.trim(), projectId: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', id] });
      qc.invalidateQueries({ queryKey: ['allTasks'] });
      setNewTaskTitle('');
    },
  });

  const toggleMut = useMutation({
    mutationFn: (task: Task) =>
      tasksApi.update(task.id, { status: task.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', id] });
      qc.invalidateQueries({ queryKey: ['allTasks'] });
    },
  });

  const updateTitleMut = useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) =>
      tasksApi.update(taskId, { title }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', id] });
      setEditingTaskId(null);
      setEditTitle('');
    },
    onError: () => Alert.alert('Erro', 'Não foi possível salvar a task'),
  });

  const deleteMut = useMutation({
    mutationFn: (taskId: string) => tasksApi.remove(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', id] });
      qc.invalidateQueries({ queryKey: ['allTasks'] });
    },
  });

  const startEditing = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setTimeout(() => editInputRef.current?.focus(), 50);
  };

  const cancelEditing = () => {
    setEditingTaskId(null);
    setEditTitle('');
  };

  const saveEdit = (taskId: string) => {
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    updateTitleMut.mutate({ taskId, title: trimmed });
  };

  if (loadingProject || !project) {
    return <View style={s.loading}><ActivityIndicator color={colors.primary} /></View>;
  }

  const sortedTasks = [...tasks].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const completed = tasks.filter((t) => t.status === 'COMPLETED').length;
  const total = tasks.length;
  const progress = total > 0 ? completed / total : 0;
  const accent = project.color;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={s.headerTitle}>
          <Text style={s.title}>{project.name}</Text>
          {project.description && <Text style={s.subtitle} numberOfLines={1}>{project.description}</Text>}
        </View>
      </View>

      {/* Progress bar */}
      <View style={s.progressContainer}>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${progress * 100}%`, backgroundColor: accent }]} />
        </View>
        <Text style={[s.progressLabel, { color: accent }]}>
          {completed} de {total} tasks concluídas
        </Text>
      </View>

      {/* New task input */}
      <View style={s.newTaskRow}>
        <AppInput
          containerStyle={{ flex: 1 }}
          placeholder="Nova task..."
          value={newTaskTitle}
          onChangeText={setNewTaskTitle}
          onSubmitEditing={() => newTaskTitle.trim() && createMut.mutate()}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[s.addBtn, { backgroundColor: accent }]}
          onPress={() => newTaskTitle.trim() && createMut.mutate()}
          disabled={createMut.isPending}
        >
          {createMut.isPending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="add" size={22} color="#fff" />}
        </TouchableOpacity>
      </View>

      {loadingTasks ? (
        <ActivityIndicator color={accent} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={sortedTasks}
          keyExtractor={(t) => t.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, gap: 8 }}
          ListEmptyComponent={
            <Text style={s.empty}>Nenhuma task ainda. Adicione acima!</Text>
          }
          renderItem={({ item: task }) => {
            const done = task.status === 'COMPLETED';
            const isEditing = editingTaskId === task.id;

            return (
              <View style={[s.taskCard, done && !isEditing && s.taskCardDone]}>
                {!isEditing && (
                  <TouchableOpacity
                    onPress={() => toggleMut.mutate(task)}
                    style={[s.checkbox, done && { backgroundColor: accent, borderColor: accent }]}
                  >
                    {done && <Ionicons name="checkmark" size={14} color="#fff" />}
                  </TouchableOpacity>
                )}

                {isEditing ? (
                  <>
                    <TextInput
                      ref={editInputRef}
                      style={s.editInput}
                      value={editTitle}
                      onChangeText={setEditTitle}
                      onSubmitEditing={() => saveEdit(task.id)}
                      returnKeyType="done"
                      autoCorrect={false}
                      selectTextOnFocus
                    />
                    <TouchableOpacity
                      style={s.editAction}
                      onPress={() => saveEdit(task.id)}
                      disabled={updateTitleMut.isPending}
                    >
                      {updateTitleMut.isPending
                        ? <ActivityIndicator size="small" color={accent} />
                        : <Ionicons name="checkmark" size={18} color={accent} />}
                    </TouchableOpacity>
                    <TouchableOpacity style={s.editAction} onPress={cancelEditing}>
                      <Ionicons name="close" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={[s.taskTitle, done && s.taskTitleDone]} numberOfLines={2}>
                      {task.title}
                    </Text>
                    <View style={s.taskActions}>
                      <TouchableOpacity onPress={() => startEditing(task)}>
                        <Ionicons name="pencil-outline" size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteMut.mutate(task.id)}>
                        <Ionicons name="trash-outline" size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, gap: 12 },
  backBtn: { width: 36, height: 36, backgroundColor: colors.surface, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  progressContainer: { paddingHorizontal: 20, marginBottom: 16 },
  progressTrack: { height: 4, backgroundColor: colors.border, borderRadius: 2, marginBottom: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  progressLabel: { fontSize: 12, fontWeight: '600' },
  newTaskRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 8 },
  addBtn: { width: 46, height: 46, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  taskCard: { backgroundColor: colors.surface, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  taskCardDone: { opacity: 0.6 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.border, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  taskTitle: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '500' },
  taskTitleDone: { textDecorationLine: 'line-through', color: colors.textMuted },
  taskActions: { flexDirection: 'row', gap: 12 },
  editInput: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '500', padding: 0 },
  editAction: { padding: 4 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 32, fontSize: 14 },
});
