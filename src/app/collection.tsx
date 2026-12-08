import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Button, Chip, Copy, Row, Screen, usePalette } from '../components/ui';
import { usePao } from '../db/pao';
import { fieldMastery, mastery, masteryLabels, masteryMarks } from '../pao/collection';
import { complete, fields, labels, numbers } from '../pao/types';

export default function Collection() {
  const { data } = usePao();
  const colors = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const [decade, setDecade] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const columns = width < 360 || fontScale >= 1.3 ? 3 : 5;
  const decadeNumbers = numbers.slice(decade * 10, decade * 10 + 10);
  const start = (target: string) => router.push({ pathname: '/entrainement', params: { target } });
  const next = numbers.find((number) => !complete(data.entries[number]));
  return <Screen>
    <Row>{Array.from({ length: 10 }, (_, index) =>
      <Chip key={index} title={`${index}0–${index}9`} active={decade === index} onPress={() => setDecade(index)} />)}</Row>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {decadeNumbers.map((number) => {
        const state = mastery(data, number);
        const entry = data.entries[number];
        const indicators = fields.map((field) => ({ field, state: fieldMastery(data, number, field) }));
        const checked = selected.includes(number);
        return <Pressable key={number} accessibilityRole={selecting ? 'checkbox' : 'button'} accessibilityState={selecting ? { checked } : undefined}
          accessibilityLabel={`${number}, ${entry?.person || 'sans personne'}, ${masteryLabels[state]}, ${indicators.map((item) =>
            `${labels[item.field]} ${masteryLabels[item.state]}`).join(', ')}`}
          onPress={() => {
            if (!selecting) router.push({ pathname: '/fiche/[number]', params: { number } });
            else if (complete(entry)) setSelected((previous) => checked ? previous.filter((item) => item !== number) : [...previous, number]);
          }}
          style={({ pressed }) => ({
            width: Math.floor((width - 40 - 8 * (columns - 1)) / columns), minHeight: 73, padding: 5, gap: 3,
            alignItems: 'center', justifyContent: 'center',
            borderWidth: 1, borderColor: checked ? colors.primary : colors.border, borderRadius: 10,
            backgroundColor: state === 'empty' ? 'transparent' : colors.surface, opacity: pressed ? 0.7 : 1,
          })}>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{number}</Text>
          <Text style={{ color: colors.primary, fontSize: 13 }}>{indicators.map((item) => masteryMarks[item.state]).join(' ')}</Text>
        </Pressable>;
      })}
    </View>
    <Copy kind="muted">Personne · Action · Objet</Copy>
    <Copy kind="muted">– À compléter · ○ Créée · ◔ En apprentissage · ● Mémorisée · ✓ Automatisée · ★ Opérationnelle</Copy>
    <Button label={`S’entraîner sur ${decade}0–${decade}9`} disabled={!decadeNumbers.some((number) => complete(data.entries[number]))}
      onPress={() => start(decadeNumbers.join(','))} />
    {next && <Button label="Créer une association" variant="secondary"
      onPress={() => router.push({ pathname: '/association/[number]', params: { number: next } })} />}
    <Button label={selecting ? 'Quitter la sélection' : 'Sélectionner des nombres'} variant="secondary"
      onPress={() => { setSelecting(!selecting); setSelected([]); }} />
    {selecting && <Button label={`Entraîner ma sélection (${selected.length})`} disabled={!selected.length}
      onPress={() => start(selected.join(','))} />}
    <Row>
      <Button label="Difficiles" variant="secondary" onPress={() => start('difficult')} />
      <Button label="À maîtriser" variant="secondary" onPress={() => start('unmastered')} />
    </Row>
  </Screen>;
}
