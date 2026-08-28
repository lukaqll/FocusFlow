import { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView, TextInput, Image,
} from 'react-native';
import { Link } from 'expo-router';
import { authApi } from '../../src/api/auth';
import { useAuthStore } from '../../src/store/auth';
import { colors } from '../../src/theme/colors';
import { AppInput } from '../../src/components/ui/AppInput';
import { extractFieldErrors, extractMessage, FieldErrors } from '../../src/api/errors';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const { setToken } = useAuthStore();
  const passwordRef = useRef<TextInput>(null);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isFormValid = isEmailValid && password.length >= 6;

  const handleLogin = async () => {
    setFieldErrors({});
    if (!email || !password) return;
    setLoading(true);
    try {
      const { data } = await authApi.login(email.trim(), password);
      await setToken(data.accessToken);
    } catch (e) {
      const fe = extractFieldErrors(e);
      if (Object.keys(fe).length > 0) {
        setFieldErrors(fe);
      } else {
        Alert.alert('Erro', extractMessage(e, 'E-mail ou senha incorretos'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={s.inner}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
        <Text style={s.title}>FocusFlow</Text>
        <Text style={s.subtitle}>Mantenha o foco, um tomate por vez.</Text>

        <View style={s.form}>
          <AppInput
            label="E-mail"
            value={email}
            onChangeText={(v) => { setEmail(v); setFieldErrors((p) => ({ ...p, email: '' })); }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            error={fieldErrors.email}
          />
          <AppInput
            ref={passwordRef}
            label="Senha"
            value={password}
            onChangeText={(v) => { setPassword(v); setFieldErrors((p) => ({ ...p, password: '' })); }}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
            error={fieldErrors.password}
          />
        </View>

        <TouchableOpacity
          style={[s.btn, (!isFormValid || loading) && s.btnDisabled]}
          onPress={handleLogin}
          disabled={!isFormValid || loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Entrar</Text>}
        </TouchableOpacity>

        <Text style={s.footer}>
          Não tem conta?{' '}
          <Link href="/(auth)/register" style={s.link}>Cadastre-se</Link>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  inner: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 48 },
  logo: { width: 96, height: 96, alignSelf: 'center', marginBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 6 },
  subtitle: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 40 },
  form: { gap: 12, marginBottom: 20 },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 24,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: { textAlign: 'center', color: colors.textMuted, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '600' },
});
