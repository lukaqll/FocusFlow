import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView, FlatList,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectsApi, Project } from '../../../src/api/projects';
import { colors } from '../../../src/theme/colors';

const PROJECT_COLORS = ['#ee6055', '#4caf50', '#2196f3', '#9c27b0', '#ff9800', '#00bcd4', '#e91e63', '#607d8b'];

function ProjectFormModal({
  visible, onClose, initial,
}: {
  visible: boolean;
  onClose: () => void;
  initial?: Project;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [color, setColor] = useState(initial?.color ?? colors.primary);

  const createMut = useMutation({
    mutationFn: () => projectsApi.create({ name: name.trim(), description: description.trim() || undefined, color }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); onClose(); },
    onError: () => Alert.alert('Erro', 'Não foi possível criar o projeto'),
  });
  const updateMut = useMutation({
    mutationFn: () => projectsApi.update(initial!.id, { name: name.trim(), description: description.trim() || undefined, color }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); onClose(); },
  });

  const isEditing = !!initial;
  const isBusy = createMut.isPending || updateMut.isPending;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={ms.backdrop}>
        <View style={ms.sheet}>
          <Text style={ms.title}>{isEditing ? 'Editar projeto' : 'Novo projeto'}</Text>

          <TextInput style={ms.input} placeholder="Nome do projeto" placeholderTextColor={colors.textMuted}
            value={name} onChangeText={setName} />
          <TextInput style={ms.input} placeholder="Descrição (opcional)" placeholderTextColor={colors.textMuted}
            value={description} onChangeText={setDescription} />

          <Text style={ms.colorLabel}>Cor</Text>
          <View style={ms.colorRow}>
            {PROJECT_COLORS.map((c) => (
              <TouchableOpacity key={c} style={[ms.colorBtn, { backgroundColor: c }, color === c && ms.colorBtnActive]}
                onPress={() => setColor(c)}>
                {color === c && <Ionicons name="checkmark" size={14} color="#fff" />}
              </TouchableOpacity>
            ))}
          </View>

          <View style={ms.btnRow}>
            <TouchableOpacity style={ms.cancelBtn} onPress={onClose}>
              <Text style={ms.cancelText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={ms.saveBtn} onPress={() => isEditing ? updateMut.mutate() : createMut.mutate()} disabled={!name.trim() || isBusy}>
              {isBusy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={ms.saveText}>{isEditing ? 'Salvar' : 'Criar'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function ProjectsScreen() {
  const qc = useQueryClient();
  const router = useRouter();
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Project | undefined>();

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list().then((r) => r.data),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => projectsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });

  const handleDelete = (p: Project) => {
    Alert.alert('Excluir projeto', `Excluir "${p.name}" e todas as suas tasks?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => deleteMut.mutate(p.id) },
    ]);
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>Projetos</Text>
        <TouchableOpacity style={s.newBtn} onPress={() => { setEditing(undefined); setModalVisible(true); }}>
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={s.newBtnText}>Novo</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 20, gap: 12 }}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="folder-open-outline" size={40} color={colors.textMuted} />
              <Text style={s.emptyText}>Nenhum projeto ainda</Text>
            </View>
          }
          renderItem={({ item: p }) => (
            <TouchableOpacity style={s.card} onPress={() => router.push(`/(app)/projects/${p.id}`)}>
              <View style={[s.cardIcon, { backgroundColor: p.color + '22' }]}>
                <View style={[s.cardIconDot, { backgroundColor: p.color }]} />
              </View>
              <View style={s.cardBody}>
                <Text style={s.cardName}>{p.name}</Text>
                {p.description && <Text style={s.cardDesc} numberOfLines={1}>{p.description}</Text>}
                <Text style={[s.cardCount, { color: p.color }]}>{p._count?.tasks ?? 0} tasks</Text>
              </View>
              <View style={s.cardActions}>
                <TouchableOpacity onPress={() => { setEditing(p); setModalVisible(true); }}>
                  <Ionicons name="pencil-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(p)}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <ProjectFormModal visible={modalVisible} onClose={() => setModalVisible(false)} initial={editing} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  newBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  cardIconDot: { width: 20, height: 20, borderRadius: 6 },
  cardBody: { flex: 1 },
  cardName: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 2 },
  cardDesc: { fontSize: 12, color: colors.textMuted, marginBottom: 4 },
  cardCount: { fontSize: 12, fontWeight: '600' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  empty: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { color: colors.textMuted, fontSize: 14 },
  danger: colors.danger,
});

const ms = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 20 },
  input: { backgroundColor: colors.surfaceAlt, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, color: colors.text, fontSize: 15, marginBottom: 12 },
  colorLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '600', marginBottom: 10 },
  colorRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 24 },
  colorBtn: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  colorBtnActive: { borderWidth: 2, borderColor: '#fff' },
  btnRow: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  cancelText: { color: colors.text, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontWeight: '700' },
});
