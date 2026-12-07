import { useTheme } from 'expo-router';
import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { styles } from '../ui';

export default function Parametres() {
  const { colors, dark } = useTheme();
  const database = useSQLiteContext();
  const [value, setValue] = useState(
    () => database.getFirstSync<{ value: number }>('SELECT value FROM installation_check WHERE id = 1')!.value,
  );
  const [error, setError] = useState(false);

  function increment() {
    try {
      const row = database.getFirstSync<{ value: number }>(
        'UPDATE installation_check SET value = value + 1 WHERE id = 1 RETURNING value',
      );
      if (!row) throw new Error('Valeur locale introuvable');
      setValue(row.value);
      setError(false);
    } catch {
      setError(true);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={[styles.subtitle, { color: colors.text }]}>
        Donnée conservée sur ce téléphone
      </Text>
      <Text accessibilityLiveRegion="polite" style={[styles.counter, { color: colors.primary }]}>
        {value}
      </Text>
      <Pressable accessibilityRole="button" onPress={increment} style={({ pressed }) => [styles.button, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
        <Text style={[styles.buttonText, { color: dark ? '#19261e' : '#ffffff' }]}>Augmenter la valeur</Text>
      </Pressable>
      {error && <Text accessibilityLiveRegion="polite" style={[styles.body, { color: colors.text }]}>L’écriture locale a échoué. Réessayez.</Text>}
      <View style={[styles.divider, { borderColor: colors.border }]} />
      <Text style={[styles.body, { color: colors.text }]}>PAO {Constants.expoConfig?.version}</Text>
    </ScrollView>
  );
}
