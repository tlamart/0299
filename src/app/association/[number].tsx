import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Chip, Copy, Input, Row, Rule, Screen } from '../../components/ui';
import { usePao } from '../../db/pao';
import { duplicates, mastery, masteryLabels, saveEntry } from '../../pao/collection';
import { availableCategory, categories, sounds, suggestions } from '../../pao/suggestions';
import { complete, fields, labels, type Association } from '../../pao/types';

const blank: Association = { person: '', action: '', object: '', note: '' };

export default function AssociationRoute() {
  const params = useLocalSearchParams<{ number: string }>();
  if (typeof params.number !== 'string' || !/^\d{2}$/.test(params.number)) {
    return <Screen><Copy>Ce nombre doit être compris entre 00 et 99.</Copy></Screen>;
  }
  return <Editor key={params.number} number={params.number} />;
}

function Editor({ number }: { number: string }) {
  const { data, change } = usePao();
  const [entry, setEntry] = useState<Association>(() => data.entries[number] ?? blank);
  const [filter, setFilter] = useState(() => availableCategory(data.preferences.category));
  const [showFilters, setShowFilters] = useState(false);
  const available = suggestions[number];
  const options = available.filter((item) => !filter || item.category === filter);

  function save(destination: 'collection' | 'next' | 'training') {
    try {
      change((current) => saveEntry(current, number, entry));
      if (destination === 'next' && number !== '99') {
        router.replace({ pathname: '/association/[number]', params: { number: String(Number(number) + 1).padStart(2, '0') } });
      } else if (destination === 'training') {
        router.replace({ pathname: '/entrainement', params: { target: number } });
      } else {
        router.dismissTo('/collection');
      }
    } catch { Alert.alert('Enregistrement impossible', 'Réessaie en gardant cet écran ouvert.'); }
  }

  return <Screen>
    <Copy kind="hero">{number} · {masteryLabels[mastery(data, number)]}</Copy>
    <Copy kind="muted">Sons possibles · {sounds[Number(number[0])]} puis {sounds[Number(number[1])]}.</Copy>
    {fields.map((field) => {
      const collisions = duplicates(data, number, entry, field);
      return <View key={field} style={{ gap: 5 }}>
        <Input label={labels[field]} value={entry[field]} maxLength={120}
          onChangeText={(value) => setEntry({ ...entry, [field]: value })} />
        {collisions.length > 0 && <Copy kind="warning">Déjà utilisé pour {collisions.join(', ')}.</Copy>}
      </View>;
    })}
    <Input label="Note personnelle (facultative)" multiline value={entry.note} maxLength={1000}
      onChangeText={(note) => setEntry({ ...entry, note })} />
    <Button label="Enregistrer et revenir à la collection" onPress={() => save('collection')} />
    {number !== '99' && <Button label="Enregistrer et créer la suivante" variant="secondary" onPress={() => save('next')} />}
    <Button label="Enregistrer et s’entraîner" variant="secondary" disabled={!complete(entry)} onPress={() => save('training')} />
    <Rule />
    <Copy kind="heading">Trouver une idée</Copy>
    <Copy>Un proche, un personnage familier ou un métier peut servir de point de départ. Imagine un geste concret et un objet facile à voir.</Copy>
    {available.length > 0 && <Button variant="secondary" label={filter || 'Filtrer par univers'}
      onPress={() => setShowFilters(!showFilters)} />}
    {showFilters && <Row>
      <Chip title="Tous" active={!filter} onPress={() => setFilter('')} />
      {categories.map((category) => <Chip key={category} title={category} active={filter === category}
        onPress={() => setFilter(category)} />)}
    </Row>}
    {available.length === 0 && <Copy kind="muted">Aucune suggestion pour {number}. Tu peux saisir ta propre idée.</Copy>}
    {available.length > 0 && options.length === 0 &&
      <Copy kind="muted">Aucune suggestion dans cet univers pour {number}. Affiche tous les univers ou saisis ta propre idée.</Copy>}
    {options.map((option) => <View key={option.person} style={{ gap: 6 }}>
      <Copy kind="muted">{option.category} · {option.kind === 'major' ? `Système majeur ${option.pronunciation}` : 'Idée intuitive'}</Copy>
      <Copy kind="heading">{option.person}</Copy>
      {option.kind === 'intuitive' && <Copy kind="muted">{option.explanation}</Copy>}
      <Copy>{option.action} {option.object}</Copy>
      <Row>{fields.map((field) => <Chip key={field} title={`Choisir · ${labels[field]}`}
        active={entry[field] === option[field]} onPress={() => setEntry({ ...entry, [field]: option[field] })} />)}</Row>
      <Rule />
    </View>)}
  </Screen>;
}
