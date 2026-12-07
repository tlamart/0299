import { useTheme } from 'expo-router';
import { type PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

export function usePalette() {
  const { colors, dark } = useTheme();
  return { ...colors, dark, muted: dark ? '#b7c8bd' : '#4e6055',
    surface: dark ? '#202c25' : '#e5eee0', onPrimary: dark ? '#162216' : '#ffffff',
    warning: dark ? '#ffd59f' : '#754310' };
}

export function Screen({ children }: PropsWithChildren) {
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.screen}>{children}</ScrollView>;
}

export function Copy({ children, kind = 'body', style }: PropsWithChildren<{
  kind?: 'hero' | 'heading' | 'body' | 'muted' | 'warning'; style?: StyleProp<TextStyle>;
}>) {
  const colors = usePalette();
  const color = kind === 'muted' ? colors.muted : kind === 'warning' ? colors.warning : colors.text;
  return <Text accessibilityRole={kind === 'hero' || kind === 'heading' ? 'header' : undefined}
    style={[s[kind], { color }, style]}>{children}</Text>;
}

export function Button({ label, onPress, variant = 'primary', disabled }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary'; disabled?: boolean;
}) {
  const colors = usePalette();
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
    accessibilityState={{ disabled }}
    style={({ pressed }) => [s.button, {
      backgroundColor: variant === 'primary' ? colors.primary : colors.surface,
      opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
    }]}>
    <Text style={{ color: variant === 'primary' ? colors.onPrimary : colors.text, fontSize: 16, fontWeight: '700' }}>
      {label}
    </Text>
  </Pressable>;
}

export function Chip({ title, active, onPress }: { title: string; active: boolean; onPress: () => void }) {
  const colors = usePalette();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
    style={[s.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.surface : 'transparent' }]}>
    <Text style={{ color: active ? colors.primary : colors.text, fontWeight: active ? '700' : '500' }}>{title}</Text>
  </Pressable>;
}

export function Row({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[s.row, style]}>{children}</View>;
}

export function Rule() {
  const { border } = usePalette();
  return <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: border }} />;
}

export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const colors = usePalette();
  return <View style={{ gap: 7 }}>
    <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...props}
      style={[s.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }, props.style]} />
  </View>;
}

export function Progress({ value, total, label }: { value: number; total: number; label: string }) {
  const colors = usePalette();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: Math.max(total, 1), now: Math.min(value, Math.max(total, 1)) }}
    style={{ height: 8, backgroundColor: colors.surface, borderRadius: 8, overflow: 'hidden' }}>
    <View style={{ width: `${Math.min(100, 100 * value / Math.max(1, total))}%`, height: '100%', backgroundColor: colors.primary }} />
  </View>;
}

export function Notice({ children }: PropsWithChildren) {
  const colors = usePalette();
  return <View style={{ padding: 16, borderRadius: 14, gap: 8, backgroundColor: colors.surface }}>{children}</View>;
}

const s = StyleSheet.create({
  screen: { padding: 20, paddingTop: 16, paddingBottom: 52, gap: 16 },
  hero: { fontSize: 37, lineHeight: 42, fontWeight: '800', letterSpacing: -1.35 },
  heading: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, lineHeight: 24 },
  muted: { fontSize: 14, lineHeight: 21 },
  warning: { fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { minHeight: 48, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 15, alignSelf: 'flex-start', justifyContent: 'center' },
  chip: { paddingVertical: 9, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, minHeight: 48, textAlignVertical: 'top' },
});
