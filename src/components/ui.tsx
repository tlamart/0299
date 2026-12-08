import { useTheme } from 'expo-router';
import { useEffect, useRef, type PropsWithChildren } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { darkPalette, lightPalette, spacing } from './theme';

export function usePalette() {
  const { dark } = useTheme();
  return { ...(dark ? darkPalette : lightPalette), dark };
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

export function Progress({ value, total, label, animated = false }: {
  value: number; total: number; label: string; animated?: boolean;
}) {
  const colors = usePalette();
  const fraction = Math.min(1, value / Math.max(1, total));
  const progress = useRef(new Animated.Value(fraction)).current;
  useEffect(() => {
    if (!animated) { progress.setValue(fraction); return; }
    const animation = Animated.timing(progress, { toValue: fraction, duration: 180, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [animated, fraction, progress]);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: Math.max(total, 1), now: Math.min(value, Math.max(total, 1)) }}
    style={{ height: 8, backgroundColor: colors.surface, borderRadius: 8, overflow: 'hidden' }}>
    <Animated.View style={{ width: animated ? progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
      : `${fraction * 100}%`, height: '100%', backgroundColor: colors.primary }} />
  </View>;
}

export function Notice({ children }: PropsWithChildren) {
  const colors = usePalette();
  return <View style={{ padding: 16, borderRadius: 14, gap: 8, backgroundColor: colors.surface }}>{children}</View>;
}

const s = StyleSheet.create({
  screen: { padding: spacing.screen, paddingTop: spacing.normal, paddingBottom: 52, gap: spacing.normal },
  hero: { fontSize: 37, lineHeight: 42, fontWeight: '800', letterSpacing: -1.35 },
  heading: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, lineHeight: 24 },
  muted: { fontSize: 14, lineHeight: 21 },
  warning: { fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { minHeight: 48, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 15, justifyContent: 'center', alignItems: 'center' },
  chip: { paddingVertical: 9, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, minHeight: 48, textAlignVertical: 'top' },
});
