import { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal, Animated,
  FlatList, Dimensions, Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { projectsApi, Project } from '../api/projects';
import { tasksApi, Task } from '../api/tasks';
import { colors } from '../theme/colors';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelect: (task: Task | null, project: Project | null) => void;
  selectedTaskId?: string | null;
};

const { height: SCREEN_H } = Dimensions.get('window');

export function TaskPickerSheet({ visible, onClose, onSelect, selectedTaskId }: Props) {
  const slideAnim = useRef(new Animated.Value(SCREEN_H)).current;

  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list().then((r) => r.data),
    enabled: visible,
  });

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: visible ? 0 : SCREEN_H,
      useNativeDriver: true,
      damping: 20,
      stiffness: 150,
    }).start();
  }, [visible]);

  type Item = Task & { project: Project };
  const allTasks: Item[] = [];

  const { data: tasksByProject = {} } = useQuery({
    queryKey: ['allTasks', projects.map((p) => p.id).join(',')],
    queryFn: async () => {
      const results: Record<string, Task[]> = {};
      await Promise.all(
        projects.map(async (p) => {
          const { data } = await tasksApi.listByProject(p.id);
          results[p.id] = data.filter((t) => t.status !== 'COMPLETED');
        })
      );
      return results;
    },
    enabled: visible && projects.length > 0,
  });

  for (const project of projects) {
    for (const task of tasksByProject[project.id] ?? []) {
      allTasks.push({ ...task, project });
    }
  }
  allTasks.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return (
    <Modal transparent visible={visible} onRequestClose={onClose} animationType="none">
      <Pressable style={s.backdrop} onPress={onClose} />
      <Animated.View style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}>
        <View style={s.handle} />
        <View style={s.header}>
          <Text style={s.title}>Selecionar task</Text>
          <TouchableOpacity onPress={onClose} style={s.closeBtn}>
            <Text style={s.closeText}>Fechar</Text>
          </TouchableOpacity>
        </View>

        {/* Opção: nenhuma task */}
        <TouchableOpacity style={[s.taskItem, !selectedTaskId && s.taskItemSelected]} onPress={() => { onSelect(null, null); onClose(); }}>
          <View style={[s.dot, { backgroundColor: colors.textMuted }]} />
          <View>
            <Text style={s.taskTitle}>Foco livre</Text>
            <Text style={s.taskProject}>Sem task vinculada</Text>
          </View>
        </TouchableOpacity>

        <FlatList
          data={allTasks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[s.taskItem, selectedTaskId === item.id && s.taskItemSelected]}
              onPress={() => { onSelect(item, item.project); onClose(); }}
            >
              <View style={[s.dot, { backgroundColor: item.project.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.taskTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={s.taskProject}>{item.project.name}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={s.empty}>Nenhuma task pendente</Text>
          }
        />
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 40,
    maxHeight: SCREEN_H * 0.7,
  },
  handle: { width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 4 },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  closeBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surfaceAlt, borderRadius: 8 },
  closeText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  taskItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4 },
  taskItemSelected: { backgroundColor: colors.surfaceAlt },
  dot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  taskTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  taskProject: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 24, fontSize: 14 },
});
