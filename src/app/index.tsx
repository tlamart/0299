import { Link, useTheme } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { styles } from '../ui';

export default function Accueil() {
  const { colors, dark } = useTheme();
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        Mon système PAO
      </Text>
      <Text style={[styles.body, { color: colors.text }]}>
        Une personne, une action et un objet pour chaque nombre de 00 à 99.
      </Text>
      <View style={[styles.divider, { borderColor: colors.border }]} />
      <Text accessibilityRole="header" style={[styles.subtitle, { color: colors.text }]}>
        Vérifier l’installation
      </Text>
      <Text style={[styles.body, { color: colors.text }]}>
        Enregistrez une valeur sur ce téléphone. Elle doit rester visible après une mise à jour de PAO.
      </Text>
      <Link href="/parametres" asChild>
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.button, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
          <Text style={[styles.buttonText, { color: dark ? '#19261e' : '#ffffff' }]}>Ouvrir les paramètres</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}
