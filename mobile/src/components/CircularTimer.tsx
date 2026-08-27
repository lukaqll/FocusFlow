import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../theme/colors';

type Props = {
  remaining: number;
  duration: number;
  sessionLabel: string;
  accentColor?: string;
  size?: number;
};

export function CircularTimer({ remaining, duration, sessionLabel, accentColor = colors.primary, size = 260 }: Props) {
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = duration > 0 ? Math.max(0, remaining / duration) : 0;
  const offset = circumference * (1 - progress);

  const minutes = Math.floor(remaining / 60).toString().padStart(2, '0');
  const seconds = (remaining % 60).toString().padStart(2, '0');

  return (
    <View style={[s.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.surfaceAlt}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={accentColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={s.center} pointerEvents="none">
        <Text style={s.time}>{minutes}:{seconds}</Text>
        <Text style={s.label}>{sessionLabel}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { position: 'relative', justifyContent: 'center', alignItems: 'center' },
  center: { position: 'absolute', alignItems: 'center' },
  time: { fontSize: 52, fontWeight: '800', color: colors.text, letterSpacing: -2 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textMuted, letterSpacing: 2, marginTop: 4 },
});
