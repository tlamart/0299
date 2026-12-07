import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Button, Copy, Notice, Progress, Rule, Screen, usePalette } from '../components/ui';
import { usePao } from '../db/pao';
import { complete } from '../pao/types';
import { planSession } from '../pao/schedule';

const destinations = [
  ['/collection', 'Collection', 'Créer et modifier mes associations'],
  ['/exercices', 'Entraînement', 'Entraîner le rappel ou composer des scènes'],
  ['/progression', 'Progression', 'Voir la maîtrise et les résultats'],
  ['/introduction', 'Comprendre le PAO', 'Essayer un exemple en six chiffres'],
  ['/parametres', 'Paramètres et sauvegardes', 'Adapter les sessions et protéger mes données'],
] as const;

export default function Home() {
  const { data } = usePao();
  const colors = usePalette();
  const count = Object.values(data.entries).filter(complete).length;
  const plan = planSession(data, new Date());
  return <Screen>
    <Copy kind="hero">Mon système PAO</Copy>
    <Copy>Aujourd’hui, quelques minutes pour associer les nombres à des scènes faciles à retrouver.</Copy>
    <Copy kind="heading">{count} sur 100 associations créées</Copy>
    <Progress value={count} total={100} label="Associations créées" />
    <Notice>
      <Copy kind="heading">Session du jour</Copy>
      <Copy>{data.preferences.minutes} min · {plan.due.length} rappels disponibles</Copy>
      {plan.resume && <Copy kind="muted">Reprise en douceur. Quelques rappels suffisent.</Copy>}
      <Button label="Ouvrir ma session" onPress={() => router.push('/apprendre')} />
    </Notice>
    {destinations.map(([href, title, detail]) => <View key={href}>
      <Pressable accessibilityRole="link" onPress={() => router.push(href)} style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8,
        opacity: pressed ? 0.65 : 1, gap: 12,
      })}>
        <View style={{ flex: 1 }}><Copy kind="heading">{title}</Copy><Copy kind="muted">{detail}</Copy></View>
        <Text style={{ color: colors.primary, fontSize: 23 }}>›</Text>
      </Pressable>
      <Rule />
    </View>)}
  </Screen>;
}
