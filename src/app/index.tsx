import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, Copy, Notice, Progress, Row, Screen, usePalette } from '../components/ui';
import { usePao } from '../db/pao';
import { summaries } from '../pao/statistics';

export default function Home() {
  const { data } = usePao();
  const palette = usePalette();
  const { created, memorized } = summaries(data, new Date());
  return <Screen>
    <Row style={{ justifyContent: 'space-between' }}>
      <Copy kind="hero" style={{ fontStyle: 'italic', fontSize: 44, lineHeight: 55 }}>
        Z<Text style={{ color: palette.primary }}>99</Text>
      </Copy>
      <Button label="Paramètres" variant="secondary" onPress={() => router.push('/parametres')} />
    </Row>
    <Copy>Entraîne ta mémoire.</Copy>
    <Notice>
      <Row style={{ justifyContent: 'space-between' }}><Copy kind="heading">Mon système PAO</Copy><Copy>{created} / 100</Copy></Row>
      <Progress value={created} total={100} label="Associations créées" />
      <Copy kind="muted">{created} créées · {memorized} maîtrisées</Copy>
    </Notice>
    <Button label="S’entraîner" onPress={() => router.push('/entrainement')} />
    <Row>
      <Button label="Ma collection" variant="secondary" onPress={() => router.push('/collection')} />
      <Button label="Mes progrès" variant="secondary" onPress={() => router.push('/progression')} />
    </Row>
    <Button label="Paramètres d’entraînement" variant="secondary" onPress={() => router.push('/reglages-entrainement')} />
  </Screen>;
}
