import { forwardRef, useState, ReactNode } from 'react';
import {
  View, Text, TextInput, TextInputProps, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

export type AppInputProps = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  containerStyle?: object;
};

export const AppInput = forwardRef<TextInput, AppInputProps>(
  ({ label, error, hint, leftIcon, rightIcon, containerStyle, secureTextEntry, style, ...props }, ref) => {
    const [focused, setFocused] = useState(false);
    const [hidden, setHidden] = useState(secureTextEntry ?? false);

    const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

    return (
      <View style={[s.wrapper, containerStyle]}>
        {!!label && <Text style={s.label}>{label}</Text>}

        <View style={[s.box, { borderColor }]}>
          {!!leftIcon && <View style={s.iconLeft}>{leftIcon}</View>}

          <TextInput
            ref={ref}
            style={[s.input, !!leftIcon && s.inputWithLeft, style]}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            secureTextEntry={hidden}
            onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
            onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
            {...props}
          />

          {secureTextEntry ? (
            <TouchableOpacity style={s.iconRight} onPress={() => setHidden((h) => !h)}>
              <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : !!rightIcon ? (
            <View style={s.iconRight}>{rightIcon}</View>
          ) : null}
        </View>

        {!!error && <Text style={s.error}>{error}</Text>}
        {!error && !!hint && <Text style={s.hint}>{hint}</Text>}
      </View>
    );
  }
);

AppInput.displayName = 'AppInput';

const s = StyleSheet.create({
  wrapper: { width: '100%' },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: colors.text,
  },
  inputWithLeft: { paddingLeft: 8 },
  iconLeft: { paddingLeft: 14 },
  iconRight: { paddingRight: 14 },
  error: { fontSize: 12, color: colors.danger, marginTop: 4 },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
});
