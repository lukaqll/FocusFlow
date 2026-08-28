import { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView, TextInput, Image,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../src/api/auth';
import { useAuthStore } from '../../src/store/auth';
import { useGoogleAuth } from '../../src/hooks/useGoogleAuth';
import { colors } from '../../src/theme/colors';
import { AppInput } from '../../src/components/ui/AppInput';
import { extractFieldErrors, extractMessage, FieldErrors } from '../../src/api/errors';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const { setToken } = useAuthStore();
  const router = useRouter();
  const { signInWithGoogle, loading: googleLoading } = useGoogleAuth();

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const clearError = (field: string) =>
    setFieldErrors((p) => ({ ...p, [field]: '' }));

  const handleRegister = async () => {
    setFieldErrors({});
    if (password !== confirm) {
      setFieldErrors({ passwordConfirmation: 'As senhas não coincidem' });
      return;
    }
    setLoading(true);
    try {
      const { data } = await authApi.register(name.trim(), email.trim(), password, confirm);
      await setToken(data.accessToken);
    } catch (e) {
      const fe = extractFieldErrors(e);
      if (Object.keys(fe).length > 0) {
        setFieldErrors(fe);
      } else {
        Alert.alert('Erro', extractMessage(e, 'Erro ao criar conta'));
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
        <TouchableOpacity style={s.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TouchableOpacity>

        <View style={s.header}>
          <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
          <Text style={s.title}>Criar conta</Text>
          <Text style={s.subtitle}>Comece sua jornada de foco</Text>
        </View>

        <TouchableOpacity
          style={s.googleBtn}
          onPress={signInWithGoogle}
          disabled={googleLoading}
        >
          <View style={{display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 7}}>
            <Ionicons name='logo-google'color='white' size={20}/>
            {googleLoading
              ? <ActivityIndicator color={colors.text} />
              : <Text style={s.googleText}>Continuar com Google</Text>}
          </View>
        </TouchableOpacity>


        <View style={s.divider}>
          <View style={s.dividerLine} />
          <Text style={s.dividerText}>ou</Text>
          <View style={s.dividerLine} />
        </View>


        <View style={s.form}>
          <AppInput
            label="Nome completo"
            value={name}
            onChangeText={(v) => { setName(v); clearError('name'); }}
            autoComplete="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            error={fieldErrors.name}
          />
          <AppInput
            ref={emailRef}
            label="E-mail"
            value={email}
            onChangeText={(v) => { setEmail(v); clearError('email'); }}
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
            onChangeText={(v) => { setPassword(v); clearError('password'); }}
            secureTextEntry
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
            error={fieldErrors.password}
          />
          <AppInput
            ref={confirmRef}
            label="Confirmar senha"
            value={confirm}
            onChangeText={(v) => { setConfirm(v); clearError('passwordConfirmation'); }}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleRegister}
            error={fieldErrors.passwordConfirmation}
          />
        </View>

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
  inner: { flexGrow: 1, paddingHorizontal: 32, paddingTop: 56, paddingBottom: 40 },
  back: { marginBottom: 24, width: 36, height: 36, backgroundColor: colors.surface, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  header: { marginBottom: 32, alignItems: 'center' },
  logo: { width: 72, height: 72, marginBottom: 8 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: 4 },
  subtitle: { fontSize: 14, color: colors.textMuted },
  form: { gap: 12, marginBottom: 20 },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, gap: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: 13 },
  googleBtn: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 24,
  },
  googleText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  footer: { textAlign: 'center', color: colors.textMuted, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '600' },
});
