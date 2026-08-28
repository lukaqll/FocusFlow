import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  TouchableOpacity, Alert, ActivityIndicator, Modal,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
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

function PasswordModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);

  useEffect(() => {
    if (visible) { setCurrent(''); setNext(''); setConfirm(''); }
  }, [visible]);

  const changeMut = useMutation({
    mutationFn: () => usersApi.changePassword({
      currentPassword: current,
      newPassword: next,
      newPasswordConfirmation: confirm,
    }),
    onSuccess: () => {
      Alert.alert('Senha alterada', 'Sua senha foi atualizada com sucesso.');
      onClose();
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message ?? 'Não foi possível alterar a senha';
      Alert.alert('Erro', Array.isArray(msg) ? msg.join('\n') : msg);
    },
  });

  const canSubmit = current.length > 0 && next.length >= 6 && confirm.length > 0 && !changeMut.isPending;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={pm.backdrop}>
          <View style={pm.sheet}>
            <View style={pm.headerRow}>
              <Text style={pm.title}>Trocar senha</Text>
              <TouchableOpacity onPress={onClose}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={pm.label}>Senha atual</Text>
            <View style={pm.inputRow}>
              <TextInput
                style={pm.input}
                value={current}
                onChangeText={setCurrent}
                secureTextEntry={!showCurrent}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                autoCorrect={false}
              />
              <TouchableOpacity onPress={() => setShowCurrent((v) => !v)} style={pm.eye}>
                <Ionicons name={showCurrent ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={pm.label}>Nova senha</Text>
            <View style={pm.inputRow}>
              <TextInput
                style={pm.input}
                value={next}
                onChangeText={setNext}
                secureTextEntry={!showNext}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor={colors.textMuted}
                autoCorrect={false}
              />
              <TouchableOpacity onPress={() => setShowNext((v) => !v)} style={pm.eye}>
                <Ionicons name={showNext ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={pm.label}>Confirmar nova senha</Text>
            <View style={pm.inputRow}>
              <TextInput
                style={[pm.input, { paddingRight: 14 }]}
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                placeholder="Repita a nova senha"
                placeholderTextColor={colors.textMuted}
                autoCorrect={false}
              />
            </View>

            <TouchableOpacity
              style={[pm.saveBtn, !canSubmit && pm.saveBtnDisabled]}
              onPress={() => changeMut.mutate()}
              disabled={!canSubmit}
            >
              {changeMut.isPending
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={pm.saveBtnText}>Salvar</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function ConfigScreen() {
  const { logout } = useAuthStore();
  const qc = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => usersApi.getMe().then((r) => r.data),
  });

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(() => Date.now());

  const [durations, setDurations] = useState({
    focusDuration: 1500,
    shortBreakDuration: 300,
    longBreakDuration: 900,
  });

  useEffect(() => {
    if (user) {
      setDurations({ focusDuration: user.focusDuration, shortBreakDuration: user.shortBreakDuration, longBreakDuration: user.longBreakDuration });
    }
  }, [user]);

  const updateMut = useMutation({
    mutationFn: (data: Partial<User>) => usersApi.updateMe(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });

  const saveName = () => {
    const trimmed = nameInput.trim();
    if (!trimmed || trimmed === user?.name) { setEditingName(false); return; }
    updateMut.mutate({ name: trimmed }, { onSuccess: () => setEditingName(false) });
  };

  const handleSlidingComplete = (field: SliderConfig['field'], minutes: number) => {
    const seconds = minutesToSeconds(minutes);
    setDurations((prev) => ({ ...prev, [field]: seconds }));
    updateMut.mutate({ [field]: seconds });
  };

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permissão necessária', 'Permita o acesso à galeria para trocar a foto.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    const contentType = asset.mimeType ?? 'image/jpeg';

    setUploadingAvatar(true);
    try {
      const { data } = await usersApi.getAvatarUploadUrl(contentType);
      console.log('[avatar] uploadUrl:', data.uploadUrl.split('?')[0]);

      const result = await FileSystem.uploadAsync(data.uploadUrl, asset.uri, {
        httpMethod: 'PUT',
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: { 'Content-Type': contentType },
      });
      console.log('[avatar] status:', result.status, '| body:', result.body?.slice(0, 200));

      if (result.status < 200 || result.status >= 300) {
        throw new Error(`status ${result.status}: ${result.body}`);
      }

      setAvatarVersion(Date.now());
      qc.invalidateQueries({ queryKey: ['me'] });
    } catch (err: any) {
      console.error('[avatar upload error]', err?.message ?? err);
      Alert.alert('Erro no upload', err?.message ?? 'Não foi possível enviar a foto.');
    } finally {
      setUploadingAvatar(false);
    }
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
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.pageTitle}>Configurações</Text>

        {isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
        ) : (
          <>
            {/* Avatar */}
            <View style={s.avatarSection}>
              <TouchableOpacity style={s.avatarWrap} onPress={handlePickAvatar} disabled={uploadingAvatar}>
                {user?.avatarUrl ? (
                  <Image source={{ uri: `${user.avatarUrl}?v=${avatarVersion}` }} style={s.avatarImage} />
                ) : (
                  <View style={s.avatarPlaceholder}>
                    <Text style={s.avatarText}>{initials}</Text>
                  </View>
                )}
                <View style={s.avatarBadge}>
                  {uploadingAvatar
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Ionicons name="camera" size={14} color="#fff" />}
                </View>
              </TouchableOpacity>
            </View>

            {/* Profile fields */}
            <View style={s.card}>
              <Text style={[s.sectionLabel, {marginTop: 10}]}>PERFIL</Text>

              {/* Name */}
              <View style={s.fieldRow}>
                <View style={s.fieldIcon}>
                  <Ionicons name="person-outline" size={16} color={colors.textMuted} />
                </View>
                <View style={s.fieldBody}>
                  <Text style={s.fieldLabel}>Nome</Text>
                  {editingName ? (
                    <TextInput
                      style={s.fieldInput}
                      value={nameInput}
                      onChangeText={setNameInput}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={saveName}
                      onBlur={saveName}
                      autoCorrect={false}
                    />
                  ) : (
                    <Text style={s.fieldValue}>{user?.name}</Text>
                  )}
                </View>
                {editingName ? (
                  <TouchableOpacity onPress={saveName} disabled={updateMut.isPending}>
                    {updateMut.isPending
                      ? <ActivityIndicator size="small" color={colors.primary} />
                      : <Ionicons name="checkmark" size={20} color={colors.primary} />}
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity onPress={() => { setNameInput(user?.name ?? ''); setEditingName(true); }}>
                    <Ionicons name="pencil-outline" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <View style={s.divider} />

              {/* Email (read-only) */}
              <View style={s.fieldRow}>
                <View style={s.fieldIcon}>
                  <Ionicons name="mail-outline" size={16} color={colors.textMuted} />
                </View>
                <View style={s.fieldBody}>
                  <Text style={s.fieldLabel}>E-mail</Text>
                  <Text style={[s.fieldValue, s.fieldValueMuted]}>{user?.email}</Text>
                </View>
                <Ionicons name="lock-closed-outline" size={16} color={colors.border} />
              </View>

              <View style={s.divider} />

              {/* Change password */}
              <TouchableOpacity style={s.fieldRow} onPress={() => setPasswordModalVisible(true)}>
                <View style={s.fieldIcon}>
                  <Ionicons name="key-outline" size={16} color={colors.textMuted} />
                </View>
                <View style={s.fieldBody}>
                  <Text style={s.fieldLabel}>Senha</Text>
                  <Text style={[s.fieldValue, s.fieldValueMuted]}>••••••••</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Timer durations */}
            <Text style={[s.sectionLabel, { marginTop: 24 }]}>DURAÇÃO DOS CICLOS</Text>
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

      <PasswordModal visible={passwordModalVisible} onClose={() => setPasswordModalVisible(false)} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  pageTitle: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 24 },

  avatarSection: { alignItems: 'center', marginBottom: 28 },
  avatarWrap: { position: 'relative' },
  avatarImage: { width: 84, height: 84, borderRadius: 42 },
  avatarPlaceholder: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primary + '33', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 32, fontWeight: '700', color: colors.primary },
  avatarBadge: { position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: colors.bg },

  card: { backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 4 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, letterSpacing: 1.2, marginBottom: 12 },

  fieldRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  fieldIcon: { width: 24, alignItems: 'center' },
  fieldBody: { flex: 1 },
  fieldLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600', marginBottom: 2 },
  fieldValue: { fontSize: 15, color: colors.text, fontWeight: '500' },
  fieldValueMuted: { color: colors.textMuted },
  fieldInput: { fontSize: 15, color: colors.text, fontWeight: '500', padding: 0, borderBottomWidth: 1, borderBottomColor: colors.primary },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 36 },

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

const pm = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  label: { fontSize: 12, fontWeight: '600', color: colors.textMuted, marginBottom: 8, marginTop: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 0 },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingHorizontal: 14, paddingVertical: 13 },
  eye: { paddingHorizontal: 14 },
  saveBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 28 },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
