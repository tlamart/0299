import { router, useLocalSearchParams } from 'expo-router';
import { Button, Copy, Notice, Screen } from '../../components/ui';
import { usePao } from '../../db/pao';
import { fieldMastery, mastery, masteryLabels, masteryMarks } from '../../pao/collection';
import { complete, fields, labels } from '../../pao/types';

export default function AssociationDetails() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const { data } = usePao();
  if (typeof number !== 'string' || !/^\d{2}$/.test(number)) return <Screen><Copy>Nombre invalide.</Copy></Screen>;
  const entry = data.entries[number];
  const cards = Object.entries(data.cards).filter(([key]) => key.startsWith(`${number}:`)).sort((a, b) =>
    Date.parse(a[1].due) - Date.parse(b[1].due));
  return <Screen>
    <Copy kind="hero">{number}</Copy>
    <Copy kind="heading">{masteryLabels[mastery(data, number)]}</Copy>
    <Notice>
      {fields.map((field) => {
        const state = fieldMastery(data, number, field);
        return <Copy key={field}>{labels[field]} · {entry?.[field] || 'À compléter'} · {masteryMarks[state]} {masteryLabels[state]}</Copy>;
      })}
      <Copy>Notes · {entry?.note || '—'}</Copy>
    </Notice>
    {cards.length > 0 && <Notice>
      <Copy kind="heading">Prochaines révisions</Copy>
      {cards.map(([key, card]) => {
        const [, field, direction] = key.split(':') as [string, keyof typeof labels, string];
        const due = Date.parse(card.due) <= Date.now() ? 'Disponible' : new Date(card.due).toLocaleString('fr-FR');
        return <Copy key={key} kind="muted">{labels[field]} · {direction === 'forward' ? 'direct' : 'inverse'} · {due}</Copy>;
      })}
    </Notice>}
    <Button label={`S’entraîner sur ${number}`} disabled={!complete(entry)}
      onPress={() => router.push({ pathname: '/entrainement', params: { target: number } })} />
    <Button label={entry ? 'Modifier' : 'Créer'} variant="secondary"
      onPress={() => router.push({ pathname: '/association/[number]', params: { number } })} />
  </Screen>;
}
