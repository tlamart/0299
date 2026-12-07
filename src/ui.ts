import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: { padding: 24, paddingTop: 36, paddingBottom: 48, gap: 20 },
  title: { fontSize: 46, lineHeight: 51, fontWeight: '700', letterSpacing: -2 },
  subtitle: { fontSize: 23, lineHeight: 30, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 25 },
  divider: { borderBottomWidth: 1, marginVertical: 6 },
  button: { minHeight: 52, borderRadius: 28, paddingHorizontal: 22, paddingVertical: 14, alignSelf: 'flex-start', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
  counter: { fontSize: 56, lineHeight: 62, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
