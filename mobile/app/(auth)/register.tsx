import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../src/api/auth';
import { useAuthStore } from '../../src/store/auth';
import { colors } from '../../src/theme/colors';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const { setToken } = useAuthStore();
  const router = useRouter();

  const handleRegister = async () => {
    if (!name || !email || !password || !confirm) return;
    if (password !== confirm) { Alert.alert('Erro', 'As senhas não coincidem'); return; }
    setLoading(true);
    try {
      const { data } = await authApi.register(name.trim(), email.trim(), password, confirm);
      await setToken(data.accessToken);
    } catch (e: any) {
      Alert.alert('Erro', e?.response?.data?.message ?? 'Erro ao criar conta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.inner} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={s.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TouchableOpacity>

        <View style={s.header}>
          <Text style={s.logo}>🍅</Text>
          <Text style={s.title}>Criar conta</Text>
          <Text style={s.subtitle}>Comece sua jornada de foco</Text>
        </View>

        <TextInput style={s.input} placeholder="Nome completo" placeholderTextColor={colors.textMuted}
          value={name} onChangeText={setName} />
        <TextInput style={s.input} placeholder="E-mail" placeholderTextColor={colors.textMuted}
          value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <TextInput style={s.input} placeholder="Senha" placeholderTextColor={colors.textMuted}
          value={password} onChangeText={setPassword} secureTextEntry />
        <TextInput style={s.input} placeholder="Confirmar senha" placeholderTextColor={colors.textMuted}
          value={confirm} onChangeText={setConfirm} secureTextEntry />

        <TouchableOpacity style={s.btn} onPress={handleRegister} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Criar conta</Text>}
        </TouchableOpacity>

        <Text style={s.footer}>
          Já tem conta?{' '}
          <Link href="/(auth)" style={s.link}>Entrar</Link>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  inner: { flexGrow: 1, paddingHorizontal: 32, paddingTop: 56, paddingBottom: 32 },
  back: { marginBottom: 24, width: 36, height: 36, backgroundColor: colors.surface, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  header: { marginBottom: 32 },
  logo: { fontSize: 36, marginBottom: 8 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 4 },
  subtitle: { fontSize: 14, color: colors.textMuted },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 15,
    marginBottom: 12,
  },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: { textAlign: 'center', color: colors.textMuted, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '600' },
});
