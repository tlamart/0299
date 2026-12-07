import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { migrate } from '../db/migrations';
import { PaoProvider } from '../db/pao';

export default function Layout() {
  const dark = useColorScheme() === 'dark';
  const base = dark ? DarkTheme : DefaultTheme;
  const colors = {
    ...base.colors,
    background: dark ? '#151c19' : '#f2f4e9',
    card: dark ? '#151c19' : '#f2f4e9',
    text: dark ? '#f0f3e7' : '#19261e',
    primary: dark ? '#c1eaa6' : '#365c30',
    border: dark ? '#536258' : '#bdc9b9',
  };

  return (
    <ThemeProvider value={{ ...base, colors }}>
      <SQLiteProvider databaseName="pao.db" onInit={async (database) => migrate(database)}>
        <PaoProvider>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShadowVisible: false }}>
            <Stack.Screen name="index" options={{ title: 'PAO' }} />
            <Stack.Screen name="collection" options={{ title: 'Collection' }} />
            <Stack.Screen name="association/[number]" options={{ title: 'Association' }} />
            <Stack.Screen name="apprendre" options={{ title: 'Session du jour' }} />
            <Stack.Screen name="exercices" options={{ title: 'Entraînement' }} />
            <Stack.Screen name="entrainement" options={{ title: 'Exercice' }} />
            <Stack.Screen name="progression" options={{ title: 'Progression' }} />
            <Stack.Screen name="introduction" options={{ title: 'Comprendre le PAO' }} />
            <Stack.Screen name="parametres" options={{ title: 'Paramètres' }} />
          </Stack>
        </PaoProvider>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
