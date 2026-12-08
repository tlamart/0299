import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { CalendarClock, Hash, Pencil, Play, Plus } from '../../components/icons';
import { Button, Copy, Disclosure, EmptyState, Glyph, IconButton, ListItem, Notice, Row, Rule, Screen } from '../../components/ui';
import { MasteryMark } from '../../components/mastery';
import { fieldIcons } from '../../components/icons';
import { numeral } from '../../components/theme';
import { usePao } from '../../db/pao';
import { fieldMastery, mastery, masteryLabels } from '../../pao/collection';
import { complete, fields, labels } from '../../pao/types';

export default function AssociationDetails() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const { data } = usePao();
  if (typeof number !== 'string' || !/^\d{2}$/.test(number)) return <Screen><EmptyState icon={Hash} title="Nombre invalide" /></Screen>;
  const entry = data.entries[number];
  const state = mastery(data, number);
  const cards = Object.entries(data.cards).filter(([key]) => key.startsWith(`${number}:`)).sort((a, b) =>
    Date.parse(a[1].due) - Date.parse(b[1].due));
  const when = (due: string) => Date.parse(due) <= Date.now() ? 'Disponible' : new Date(due).toLocaleString('fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
  const edit = () => router.push({ pathname: '/association/[number]', params: { number } });
  return <Screen footer={entry ? <Button label="S’entraîner" icon={Play} disabled={!complete(entry)}
    onPress={() => router.push({ pathname: '/entrainement', params: { target: number } })} /> :
    <Button label="Créer" icon={Plus} onPress={edit} />}>
    <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
      <View>
        <Copy kind="hero" style={numeral}>{number}</Copy>
        <Row><MasteryMark state={state} /><Copy kind="muted">{masteryLabels[state]}</Copy></Row>
      </View>
      <IconButton icon={entry ? Pencil : Plus} label={entry ? 'Modifier l’association' : 'Créer l’association'} onPress={edit} />
    </Row>
    <Notice>
      {fields.map((field, index) => {
        const level = fieldMastery(data, number, field);
        return <View key={field} style={{ gap: 8 }}>
          {index > 0 && <Rule />}
          <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <Glyph icon={fieldIcons[field]} tone={field} />
            <View style={{ flex: 1, gap: 3 }}>
              <Copy kind="muted" tone={field}>{labels[field]}</Copy>
              <Copy kind="heading">{entry?.[field] || 'À compléter'}</Copy>
              <Row><MasteryMark state={level} size={15} /><Copy kind="muted">{masteryLabels[level]}</Copy></Row>
            </View>
          </Row>
        </View>;
      })}
    </Notice>
    {!!entry?.note && <Disclosure title="Notes personnelles"><Copy>{entry.note}</Copy></Disclosure>}
    {cards.length > 0 ? <Disclosure title="Prochaines révisions" icon={CalendarClock} value={when(cards[0][1].due)}>
      {cards.map(([key, card]) => {
        const [, field, direction] = key.split(':') as [string, keyof typeof labels, string];
        return <ListItem key={key} icon={fieldIcons[field]} tone={field}
          title={`${labels[field]} · ${direction === 'forward' ? 'direct' : 'inverse'}`} value={when(card.due)} />;
      })}
    </Disclosure> : <ListItem title="Aucune révision planifiée" icon={CalendarClock} />}
  </Screen>;
}
