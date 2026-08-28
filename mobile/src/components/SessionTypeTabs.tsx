import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SessionType } from '../api/sessions';
import { colors } from '../theme/colors';

const TABS: { type: SessionType; label: string }[] = [
  { type: 'FOCUS', label: 'Foco' },
  { type: 'SHORT_BREAK', label: 'Pausa' },
  { type: 'LONG_BREAK', label: 'Pausa Longa' },
];

type Props = {
  active: SessionType;
  onChange: (type: SessionType) => void;
  disabled?: boolean;
  color?: string
};

export function SessionTypeTabs({ active, onChange, disabled, color=colors.primary }: Props) {

  const s = StyleSheet.create({
    row: { flexDirection: 'row', gap: 8 },
    tab: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: 'center',
    },
    tabActive: { backgroundColor: color },
    tabText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
    tabTextActive: { color: '#fff' },
  });

  return (
    <View style={s.row}>
      {TABS.map((tab) => {
        const isActive = tab.type === active;
        return (
          <TouchableOpacity
            key={tab.type}
            style={[s.tab, isActive && s.tabActive]}
            onPress={() => onChange(tab.type)}
            disabled={disabled}
          >
            <Text style={[s.tabText, isActive && s.tabTextActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}


