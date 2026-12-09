import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ToastAndroid, View } from 'react-native';
import { Hash, ListFilter, Play, Plus, Save, Sparkles, fieldIcons } from '../../components/icons';
import { Button, Chip, Copy, Disclosure, EmptyState, Input, ListItem, Notice, Row, Screen } from '../../components/ui';
import { playFeedback } from '../../components/sensory';
import { habitOptions } from '../../pao/habit';
import { chapterNumbers } from '../../pao/challenges';
import { usePao } from '../../db/pao';
import { nextDailyCreation } from '../../pao/daily';
import { duplicates, saveEntry } from '../../pao/collection';
import { availableCategory, categories, sounds, suggestions } from '../../pao/suggestions';
import { complete, fields, labels, type Association } from '../../pao/types';

const blank: Association = { person: '', action: '', object: '', note: '' };

export default function AssociationRoute() {
  const params = useLocalSearchParams<{ number: string; daily?: string; scene?: string; priority?: string }>();
  if (typeof params.number !== 'string' || !/^\d{2}$/.test(params.number)) {
    return <Screen><EmptyState icon={Hash} title="Nombre invalide" /></Screen>;
  }
  return <Editor key={params.number} number={params.number} daily={params.daily === 'create'} scene={params.scene} priority={params.priority === '1'} />;
}

function Editor({ number, daily, scene, priority }: { number: string; daily: boolean; scene?: string; priority: boolean }) {
  const { data, change } = usePao();
  const [entry, setEntry] = useState<Association>(() => data.entries[number] ?? blank);
  const [filter, setFilter] = useState(() => availableCategory(data.preferences.category));
  const [showFilters, setShowFilters] = useState(false);
  const available = suggestions[number];
  const options = available.filter((item) => !filter || item.category === filter);

  function save(destination: 'collection' | 'next' | 'training') {
    try {
      let next: string | undefined;
      let milestone = false;
      change((current) => {
        const updated = saveEntry(current, number, entry);
        milestone = !complete(current.entries[number]) && chapterNumbers(number[0]).every((key) => complete(updated.entries[key]));
        if (daily && destination === 'next') next = nextDailyCreation(updated, number, priority);
        return updated;
      });
      if (milestone && Platform.OS === 'android') {
        ToastAndroid.show('Dizaine complète · ' + number[0] + '0–' + number[0] + '9', ToastAndroid.SHORT);
        void playFeedback('milestone', { vibration: data.preferences.training?.vibration ?? true, sound: habitOptions(data).sound }, true)
          .catch(() => console.warn('Le retour sensoriel Z99 a échoué.'));
      }
      if (scene) router.dismissTo({ pathname: '/mes-scenes/[id]', params: { id: scene } });
      else if (daily) {
        if (next) router.replace({ pathname: '/association/[number]', params: { number: next, daily: 'create', priority: priority ? '1' : '0' } });
        else router.dismissTo('/quotidien');
      } else if (destination === 'next' && number !== '99') {
        router.replace({ pathname: '/association/[number]', params: { number: String(Number(number) + 1).padStart(2, '0') } });
      } else if (destination === 'training') {
        router.replace({ pathname: '/entrainement', params: { target: number } });
      } else {
        router.dismissTo('/collection');
      }
    } catch { Alert.alert('Enregistrement impossible', 'Réessaie en gardant cet écran ouvert.'); }
  }

  return <Screen>
    <Copy kind="hero">{number}</Copy>
    {fields.map((field) => {
      const collisions = duplicates(data, number, entry, field);
      return <View key={field} style={{ gap: 5 }}>
        <Input label={labels[field]} icon={fieldIcons[field]} tone={field} value={entry[field]} maxLength={120}
          onChangeText={(value) => setEntry({ ...entry, [field]: value })} />
        {collisions.length > 0 && <Copy kind="warning">Déjà utilisé pour {collisions.join(', ')}.</Copy>}
      </View>;
    })}
    <Disclosure title="Notes" value={entry.note ? 'Ajoutées' : 'Facultatives'}>
      <Input label="Notes personnelles" multiline value={entry.note} maxLength={1000}
        onChangeText={(note) => setEntry({ ...entry, note })} />
    </Disclosure>
    <Disclosure title="Suggestions" icon={Sparkles} value={String(options.length)}>
      <Copy kind="muted">Sons · {sounds[Number(number[0])]} puis {sounds[Number(number[1])]}</Copy>
      {available.length > 0 && <ListItem icon={ListFilter} title="Univers" value={filter || 'Tous'}
        expanded={showFilters} onPress={() => setShowFilters(!showFilters)} />}
      {showFilters && <Row>
        <Chip title="Tous" active={!filter} onPress={() => setFilter('')} />
        {categories.map((category) => <Chip key={category} title={category} active={filter === category}
          onPress={() => setFilter(category)} />)}
      </Row>}
      {options.length === 0 && <Copy kind="muted">{available.length ? 'Aucune suggestion dans cet univers.' : 'Aucune suggestion.'}</Copy>}
      {options.map((option) => <Notice key={option.person}>
        <Copy kind="muted">{option.category}</Copy>
        <Copy kind="heading">{option.person}</Copy>
        <Copy>{option.action} {option.object}</Copy>
        <Copy kind="muted">{option.kind === 'intuitive' ? option.explanation : `Système majeur · ${option.pronunciation}`}</Copy>
        <Row>{fields.map((field) => <Chip key={field} title={labels[field]} icon={fieldIcons[field]} tone={field}
          active={entry[field] === option[field]} onPress={() => setEntry({ ...entry, [field]: option[field] })} />)}</Row>
      </Notice>)}
    </Disclosure>
    <Button label="Enregistrer" icon={Save} onPress={() => save('collection')} />
    {!scene && (daily || number !== '99') && <Button label="Enregistrer et continuer" icon={Plus} variant="secondary"
      disabled={daily && !complete(entry)} onPress={() => save('next')} />}
    {!daily && !scene && <Button label="Enregistrer et s’entraîner" icon={Play} variant="plain" disabled={!complete(entry)} onPress={() => save('training')} />}
  </Screen>;
}
