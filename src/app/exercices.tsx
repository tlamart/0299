import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Copy, Rule, Screen } from '../components/ui';
import { modeLabels } from '../pao/exercises';
import { modes, type Mode } from '../pao/types';

const descriptions: Record<Mode, string> = {
  direct: 'Retrouve un élément à partir du nombre.',
  inverse: 'Retrouve le nombre à partir d’un élément.',
  chrono: 'Mesure le temps écoulé jusqu’à la révélation.',
  recognition: 'Choisis l’élément correspondant parmi plusieurs réponses.',
  encode: 'Six chiffres donnent une personne, une action et un objet.',
  decode: 'Retrouve les six chiffres d’une scène.',
  sequence: 'Mémorise une ou plusieurs scènes, puis restitue la suite.',
};

export default function Exercises() {
  return <Screen>
    <Copy kind="hero">Entraînement libre</Copy>
    <Copy>Entraîne un geste précis. Les exercices gardent leur propre score et leur propre temps.</Copy>
    {modes.map((mode) => <View key={mode} style={{ gap: 7 }}>
      <Rule />
      <Copy kind="heading">{modeLabels[mode]}</Copy>
      <Copy kind="muted">{descriptions[mode]}</Copy>
      <Button label={`Ouvrir · ${modeLabels[mode]}`} variant="secondary"
        onPress={() => router.push({ pathname: '/entrainement', params: { mode } })} />
    </View>)}
  </Screen>;
}
