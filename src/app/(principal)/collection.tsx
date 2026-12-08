import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Activity, Check, CheckSquare, Info, Play, Plus, Target, X, fieldIcons } from '../../components/icons';
import { Button, Chip, Copy, Glyph, IconButton, Row, Screen, SectionHeader, usePalette } from '../../components/ui';
import { MasteryMark } from '../../components/mastery';
import { numeral } from '../../components/theme';
import { usePao } from '../../db/pao';
import { fieldMastery, mastery, masteryLabels } from '../../pao/collection';
import { complete, fields, labels, numbers } from '../../pao/types';

export default function Collection() {
  const { data } = usePao();
  const colors = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const [decade, setDecade] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const compact = width < 360 || fontScale >= 1.3;
  const tileWidth = fontScale >= 1.8 ? '47%' : compact ? '30%' : '18%';
  const decadeNumbers = numbers.slice(decade * 10, decade * 10 + 10);
  const start = (target: string) => router.push({ pathname: '/entrainement', params: { target } });
  const next = numbers.find((number) => !complete(data.entries[number]));
  return <Screen tab>
    <SectionHeader title={selecting ? `Sélection · ${selected.length}` : 'Dizaines'} action={<Row style={{ flexWrap: 'nowrap' }}>
      <IconButton icon={selecting ? X : CheckSquare} selected={selecting}
        label={selecting ? 'Quitter la sélection' : 'Sélectionner des nombres'}
        onPress={() => { setSelecting(!selecting); setSelected([]); }} />
      <IconButton icon={Info} label="Aide sur les états de maîtrise" onPress={() => Alert.alert('Maîtrise des associations',
        'Chaque case montre l’état de la personne, de l’action puis de l’objet. Du plus tôt au plus avancé : à compléter, créée, en apprentissage, mémorisée, automatisée, opérationnelle. La fiche donne le détail.')} />
    </Row>} />
    <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator accessibilityLabel="Dizaines" contentContainerStyle={{ gap: 8 }}>
      {Array.from({ length: 10 }, (_, index) =>
        <Chip key={index} title={`${index}0–${index}9`} active={decade === index} onPress={() => setDecade(index)} />)}
    </ScrollView>
    <Row style={{ justifyContent: 'space-between', gap: 6 }}>
      {fields.map((field) => <Row key={field} style={{ gap: 4 }}><Glyph icon={fieldIcons[field]} tone={field} size={17} />
        <Copy kind="muted" tone={field}>{labels[field]}</Copy></Row>)}
    </Row>
    <Row style={{ alignItems: 'stretch' }}>
      {decadeNumbers.map((number) => {
        const state = mastery(data, number);
        const entry = data.entries[number];
        const indicators = fields.map((field) => ({ field, state: fieldMastery(data, number, field) }));
        const checked = selected.includes(number);
        const disabled = selecting && !complete(entry);
        return <Pressable key={number} accessibilityRole={selecting ? 'checkbox' : 'button'} disabled={disabled}
          accessibilityState={selecting ? { checked, disabled } : undefined}
          accessibilityLabel={`${number}, ${entry?.person || 'sans personne'}, ${masteryLabels[state]}, ${indicators.map((item) =>
            `${labels[item.field]} ${masteryLabels[item.state]}`).join(', ')}`}
          onPress={() => {
            if (!selecting) router.push({ pathname: '/fiche/[number]', params: { number } });
            else setSelected((previous) => checked ? previous.filter((item) => item !== number) : [...previous, number]);
          }}
          style={({ pressed }) => ({
            width: tileWidth, minHeight: 75, paddingVertical: 8, paddingHorizontal: 2, gap: 3,
            alignItems: 'center', justifyContent: 'center', borderWidth: checked ? 2 : 1,
            borderColor: checked ? colors.primary : colors.outline, borderRadius: 12,
            backgroundColor: checked ? colors.selected : state === 'empty' ? 'transparent' : colors.surface,
            opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
          })}>
          <Text style={{ ...numeral, color: colors.text, fontSize: 24, fontWeight: '800' }}>{number}</Text>
          <Row style={{ gap: 2, flexWrap: 'nowrap' }}>
            {indicators.map((item) => <MasteryMark key={item.field} state={item.state} size={14} />)}
          </Row>
          {checked && <Glyph icon={Check} tone="primary" size={14} />}
        </Pressable>;
      })}
    </Row>
    {selecting ? <Button label="Entraîner ma sélection" icon={Play} disabled={!selected.length}
      onPress={() => start(selected.join(','))} /> : <>
      <Button label={`S’entraîner · ${decade}0–${decade}9`} icon={Play}
        disabled={!decadeNumbers.some((number) => complete(data.entries[number]))} onPress={() => start(decadeNumbers.join(','))} />
      {next && <Button label="Créer une association" icon={Plus} variant="secondary"
        onPress={() => router.push({ pathname: '/association/[number]', params: { number: next } })} />}
      <Row>
        <Button label="Difficiles" icon={Activity} variant="plain" onPress={() => start('difficult')} />
        <Button label="À maîtriser" icon={Target} variant="plain" onPress={() => start('unmastered')} />
      </Row>
    </>}
  </Screen>;
}
