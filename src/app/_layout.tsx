import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { migrate } from '../db/migrations';
import { PaoProvider, usePao } from '../db/pao';

import { darkPalette, lightPalette } from '../components/theme';

export default function Layout() {
  return <SQLiteProvider databaseName="pao.db" onInit={async (database) => migrate(database)}>
    <PaoProvider><Navigation /></PaoProvider>
  </SQLiteProvider>;
}

function Navigation() {
  const { data } = usePao();
  const system = useColorScheme();
  const theme = data.preferences.training?.theme ?? 'system';
  const dark = theme === 'dark' || (theme === 'system' && system === 'dark');
  const base = dark ? DarkTheme : DefaultTheme;
  const palette = dark ? darkPalette : lightPalette;
  const colors = { ...base.colors, ...palette, card: palette.background };
  return <ThemeProvider value={{ ...base, colors }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="(principal)" options={{ headerShown: false }} />
      <Stack.Screen name="fiche/[number]" options={{ title: 'Association' }} />
      <Stack.Screen name="association/[number]" options={{ title: 'Modifier l’association' }} />
      <Stack.Screen name="quotidien" options={{ title: 'Parcours du jour' }} />
      <Stack.Screen name="entrainement" options={{ title: 'Entraînement' }} />
      <Stack.Screen name="reglages-entrainement" options={{ title: 'Réglages d’entraînement' }} />
      <Stack.Screen name="introduction" options={{ title: 'Comprendre le PAO' }} />
      <Stack.Screen name="parametres" options={{ title: 'Paramètres' }} />
    </Stack>
  </ThemeProvider>;
}
