import { useTheme } from 'expo-router';
import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { ChevronDown, ChevronRight, Check, Info, type LucideIcon } from './icons';
import { darkPalette, iconSize, lightPalette, numeral, spacing, touchSize } from './theme';

export type Tone = Exclude<keyof typeof darkPalette, 'background' | 'surface' | 'selected'>;

export function usePalette() {
  const { dark } = useTheme();
  return { ...(dark ? darkPalette : lightPalette), dark };
}

export function Screen({ children, top = false, tab = false, footer, contentStyle }: PropsWithChildren<{
  top?: boolean; tab?: boolean; footer?: ReactNode; contentStyle?: StyleProp<ViewStyle>;
}>) {
  const { background } = usePalette();
  const edges = { top: top ? 'additive' : 'off', left: 'additive', right: 'additive', bottom: tab || footer ? 'off' : 'additive' } as const;
  return <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: background }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.screen, contentStyle]}>{children}</ScrollView>
    {footer && <SafeAreaView edges={['bottom']} style={[s.footer, { backgroundColor: background }]}>{footer}</SafeAreaView>}
  </SafeAreaView>;
}

export function Copy({ children, kind = 'body', style, tone }: PropsWithChildren<{
  kind?: 'hero' | 'heading' | 'body' | 'muted' | 'warning' | 'value'; style?: StyleProp<TextStyle>; tone?: Tone;
}>) {
  const colors = usePalette();
  const color = colors[tone ?? (kind === 'muted' || kind === 'warning' ? kind : 'text')];
  return <Text accessibilityRole={kind === 'hero' || kind === 'heading' ? 'header' : undefined}
    style={[s[kind], { color }, style]}>{children}</Text>;
}

export function Glyph({ icon: Icon, tone = 'muted', size = iconSize }: { icon: LucideIcon; tone?: Tone; size?: number }) {
  const colors = usePalette();
  return <Icon color={colors[tone]} size={size} strokeWidth={2} accessible={false} importantForAccessibility="no" />;
}

export function Button({ label, onPress, variant = 'primary', disabled = false, icon, tone, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'plain';
  disabled?: boolean; icon?: LucideIcon; tone?: Tone; style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const ink = tone ?? (variant === 'primary' ? 'onPrimary' : 'text');
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
    accessibilityLabel={label} accessibilityState={{ disabled }}
    style={({ pressed }) => [s.button, {
      backgroundColor: variant === 'primary' ? colors.primary : variant === 'secondary' ? colors.surface : 'transparent',
      borderWidth: variant === 'secondary' ? 1 : 0,
      borderColor: tone ? colors[tone] : colors.outline,
      opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
    }, style]}>
    {icon && <Glyph icon={icon} tone={ink} />}
    <Text style={{ color: colors[ink], fontSize: 16, fontWeight: '700', textAlign: 'center', flexShrink: 1 }}>{label}</Text>
  </Pressable>;
}

export function IconButton({ icon, label, onPress, disabled = false, selected, tone = 'text' }: {
  icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean; selected?: boolean; tone?: Tone;
}) {
  const colors = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.iconButton, {
      borderColor: selected ? colors.primary : colors.outline,
      backgroundColor: selected ? colors.selected : colors.surface, opacity: disabled ? 0.45 : pressed ? 0.76 : 1,
    }]}>
    <Glyph icon={icon} tone={selected ? 'primary' : tone} />
  </Pressable>;
}

export function Chip({ title, active, onPress, icon, tone }: { title: string; active: boolean; onPress: () => void; icon?: LucideIcon; tone?: Tone }) {
  const colors = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ selected: active }} onPress={onPress}
    style={[s.chip, { borderColor: active ? colors.primary : colors.outline, backgroundColor: active ? colors.selected : 'transparent' }]}>
    {icon && <Glyph icon={icon} tone={tone ?? (active ? 'primary' : 'text')} size={17} />}
    {active && <Glyph icon={Check} tone="primary" size={16} />}
    <Text style={{ color: active ? colors.primary : colors.text, fontWeight: active ? '700' : '500', flexShrink: 1 }}>{title}</Text>
  </Pressable>;
}

export function Row({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[s.row, style]}>{children}</View>;
}

export function Rule() {
  const { border } = usePalette();
  return <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: border }} />;
}

export function Input({ label, icon, tone = 'muted', ...props }: TextInputProps & { label: string; icon?: LucideIcon; tone?: Tone }) {
  const colors = usePalette();
  return <View style={{ gap: spacing.xs }}>
    <Row>{icon && <Glyph icon={icon} tone={tone} size={18} />}
      <Text style={{ color: colors.text, fontWeight: '600', flexShrink: 1 }}>{label}</Text></Row>
    <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...props}
      style={[s.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.outline }, props.style]} />
  </View>;
}

export function Progress({ value, total, label, animated = false, tone = 'primary' }: {
  value: number; total: number; label: string; animated?: boolean; tone?: Tone;
}) {
  const colors = usePalette();
  const fraction = Math.max(0, Math.min(1, value / Math.max(1, total)));
  const progress = useRef(new Animated.Value(fraction)).current;
  useEffect(() => {
    if (!animated) { progress.setValue(fraction); return; }
    const animation = Animated.timing(progress, { toValue: fraction, duration: 180, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [animated, fraction, progress]);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: Math.max(total, 1), now: Math.max(0, Math.min(value, Math.max(total, 1))) }}
    style={{ height: 7, backgroundColor: colors.border, borderRadius: 8, overflow: 'hidden' }}>
    <Animated.View style={{ width: animated ? progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
      : `${fraction * 100}%`, height: '100%', backgroundColor: colors[tone] }} />
  </View>;
}

export function ProgressRing({ value, size = 120 }: { value: number; size?: number }) {
  const colors = usePalette();
  const circumference = 2 * Math.PI * 50;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Associations créées"
    accessibilityValue={{ min: 0, max: 100, now: value }} style={[s.ring, { width: size, height: size }]}>
    <Svg width={size} height={size} viewBox="0 0 120 120" accessible={false}>
      <Circle cx={60} cy={60} r={50} stroke={colors.border} strokeWidth={8} fill="none" />
      {value > 0 && <Circle cx={60} cy={60} r={50} stroke={colors.primary} strokeWidth={8} fill="none"
        rotation={-90} originX={60} originY={60} strokeLinecap="round"
        strokeDasharray={[circumference, circumference]} strokeDashoffset={circumference * (1 - value / 100)} />}
    </Svg>
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[s.ring, { flex: 1 }]}>
        <Copy kind="value">{value}</Copy>
        <Copy kind="muted">/ 100</Copy>
      </View>
    </View>
  </View>;
}

export function Notice({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const colors = usePalette();
  return <View style={[s.notice, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>;
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
    <Copy kind="heading" style={{ flexShrink: 1 }}>{title}</Copy>{action}
  </Row>;
}

export function ListItem({ icon, title, value, onPress, disabled = false, expanded, tone, plain = false }: {
  icon?: LucideIcon; title: string; value?: string; onPress?: () => void; disabled?: boolean;
  expanded?: boolean; tone?: Tone; plain?: boolean;
}) {
  const content = <>
    {icon && <Glyph icon={icon} tone={tone ?? 'primary'} />}
    <Copy style={{ flex: 1 }}>{title}</Copy>
    {value !== undefined && <Copy kind="muted" style={{ maxWidth: '42%', textAlign: 'right' }}>{value}</Copy>}
    {onPress && !plain && <Glyph icon={expanded ? ChevronDown : ChevronRight} size={17} />}
  </>;
  if (!onPress) return <View style={s.listItem}>{content}</View>;
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
    accessibilityLabel={value ? `${title}, ${value}` : title}
    accessibilityState={{ disabled, expanded }}
    style={({ pressed }) => [s.listItem, { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 }]}>{content}</Pressable>;
}

export function SwitchRow({ title, value, onChange, icon }: {
  title: string; value: boolean; onChange: (value: boolean) => void; icon?: LucideIcon;
}) {
  const colors = usePalette();
  return <View style={s.listItem}>
    {icon && <Glyph icon={icon} tone="primary" />}
    <Copy style={{ flex: 1 }}>{title}</Copy>
    <Switch accessibilityLabel={title} value={value} onValueChange={onChange} style={s.switchTarget}
      trackColor={{ true: colors.primary, false: colors.outline }} thumbColor={value ? colors.onPrimary : colors.text} />
  </View>;
}

export function StatTile({ label, value, icon, tone = 'primary' }: {
  label: string; value: string | number; icon: LucideIcon; tone?: Tone;
}) {
  return <View accessible accessibilityLabel={`${label}, ${value}`} style={s.stat}>
    <Glyph icon={icon} tone={tone} size={18} />
    <Copy kind="value" tone={tone}>{value}</Copy>
    <Copy kind="muted">{label}</Copy>
  </View>;
}

export function Disclosure({ title, icon = Info, value, children }: PropsWithChildren<{
  title: string; icon?: LucideIcon; value?: string;
}>) {
  const [expanded, setExpanded] = useState(false);
  return <View>
    <ListItem title={title} icon={icon} value={value} expanded={expanded} onPress={() => setExpanded(!expanded)} />
    {expanded && <View style={s.disclosure}>{children}</View>}
  </View>;
}

export function EmptyState({ icon, title, detail }: { icon: LucideIcon; title: string; detail?: string }) {
  return <Notice><Glyph icon={icon} size={24} /><Copy>{title}</Copy>
    {detail && <Copy kind="muted">{detail}</Copy>}</Notice>;
}

const s = StyleSheet.create({
  screen: { padding: spacing.screen, paddingTop: spacing.normal, paddingBottom: spacing.large, gap: spacing.normal, flexGrow: 1 },
  footer: { paddingHorizontal: spacing.screen, paddingTop: spacing.small, paddingBottom: spacing.small, gap: spacing.small },
  hero: { fontSize: 37, lineHeight: 44, fontWeight: '800', letterSpacing: -1.35 },
  heading: { fontSize: 20, lineHeight: 27, fontWeight: '700', letterSpacing: -0.3 },
  value: { ...numeral, fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.6 },
  body: { fontSize: 16, lineHeight: 23 },
  muted: { fontSize: 14, lineHeight: 20 },
  warning: { fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.small, alignItems: 'center' },
  button: { minHeight: touchSize, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 10,
    flexDirection: 'row', gap: spacing.small, justifyContent: 'center', alignItems: 'center' },
  iconButton: { width: touchSize, height: touchSize, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingVertical: 9, paddingHorizontal: 11, minHeight: touchSize, minWidth: touchSize, alignItems: 'center',
    flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', borderRadius: 12, borderWidth: 1, maxWidth: '100%' },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, minHeight: touchSize, textAlignVertical: 'top' },
  listItem: { minHeight: touchSize, flexDirection: 'row', gap: spacing.small, alignItems: 'center', paddingVertical: spacing.xs },
  switchTarget: { minWidth: touchSize, minHeight: touchSize, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, minWidth: 80, gap: spacing.xs },
  ring: { justifyContent: 'center', alignItems: 'center' },
  notice: { padding: spacing.normal, borderRadius: 16, gap: spacing.small, borderWidth: 1 },
  disclosure: { paddingTop: spacing.xs, paddingBottom: spacing.small, gap: spacing.small },
});
