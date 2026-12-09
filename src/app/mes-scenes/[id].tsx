import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { CalendarClock, Layers, Pencil, Play, Plus, Save } from '../../components/icons';
import { Button, Copy, Disclosure, EmptyState, Input, ListItem, Notice, Row, Screen, SectionHeader } from '../../components/ui';
import { usePao } from '../../db/pao';
import { parseSceneNumber, refreshScene, reviewScene, saveScene, sceneAnswer, sceneMatches, sceneNumberSign, sceneParts, sceneState, type PersonalScene, type SceneDraft } from '../../pao/scenes';
import { labels } from '../../pao/types';
import { fieldIcons } from '../../components/icons';
import { playFeedback } from '../../components/sensory';
import { habitOptions } from '../../pao/habit';

const empty: SceneDraft = { title: '', original: '', format: '', note: '', descriptions: [] };
const states = { construction: 'En construction', ready: 'Prête', learning: 'En apprentissage', memorized: 'Mémorisée' };

export default function SceneRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = usePao();
  const scene = data.scenes?.find((item) => item.id === id);
  if (id === 'nouvelle' || scene) return <Builder key={id} scene={scene} />;
  return <Screen><EmptyState icon={Layers} title="Information introuvable" /></Screen>;
}

function Builder({ scene }: { scene?: PersonalScene }) {
  const { data, change } = usePao();
  const [editing, setEditing] = useState(!scene);
  const [draft, setDraft] = useState<SceneDraft>(scene ?? empty);
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<boolean>();
  const [recalling, setRecalling] = useState(false);
  const began = useRef(0);
  const submitted = useRef(false);
  const set = <K extends keyof SceneDraft>(key: K, value: SceneDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  function store(confirm = false) {
    const id = scene?.id ?? ('s-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
    try {
      change((current) => saveScene(current, id, draft, confirm));
      setMessage('');
      if (!scene) router.replace({ pathname: '/mes-scenes/[id]', params: { id } });
      else setEditing(false);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Enregistrement impossible.'); }
  }

  if (editing) {
    const digits = parseSceneNumber(draft.original);
    return <Screen>
      <Input label="Titre" value={draft.title} maxLength={100} onChangeText={(text) => set('title', text)} />
      <Input label="Information originale" value={draft.original} maxLength={260} onChangeText={(text) => set('original', text)} placeholder="14/07/1789" />
      {digits && <Copy kind="muted">{digits.length} chiffres · {Math.ceil(digits.length / 6)} scène(s)</Copy>}
      {!!draft.original && !digits && <Copy kind="warning">Entre une suite de 1 à 120 chiffres, avec séparateurs ou unité en fin de saisie.</Copy>}
      <Input label="Format (facultatif)" value={draft.format} maxLength={60} onChangeText={(text) => set('format', text)} placeholder="Date, téléphone…" />
      <Input label="Note (facultative)" value={draft.note} multiline maxLength={1000} onChangeText={(text) => set('note', text)} />
      {digits && <Disclosure title="Descriptions des scènes">
        {Array.from({ length: Math.ceil(digits.length / 6) }, (_, index) => <Input key={index}
          label={'Scène ' + (index + 1)} value={draft.descriptions[index] ?? ''} multiline maxLength={500}
          onChangeText={(text) => set('descriptions', Array.from({ length: Math.ceil(digits.length / 6) },
            (_, position) => position === index ? text : draft.descriptions[position] ?? ''))} />)}
      </Disclosure>}
      <Button label="Enregistrer" icon={Save} disabled={!digits || !draft.title.trim()} onPress={() => {
        if (scene && (digits !== scene.digits || sceneNumberSign(draft.original) !== sceneNumberSign(scene.original))) Alert.alert('Changer la suite ?', 'Les rappels précédents restent dans l’historique. La nouvelle suite aura sa propre échéance.',
          [{ text: 'Annuler', style: 'cancel' }, { text: 'Actualiser', onPress: () => store(true) }]);
        else store();
      }} />
      {!!message && <Copy kind="warning">{message}</Copy>}
    </Screen>;
  }
  if (!scene) return null;
  const state = sceneState(data, scene);
  if (recalling) return <Screen>
    <Copy kind="hero">{scene.title}</Copy>
    {scene.format && <Copy kind="muted">{scene.format}</Copy>}
    {result === undefined ? <>
      <Input label="Suite numérique" value={answer} maxLength={260} keyboardType={/^[−-]/.test(scene.original) ? 'default' : 'number-pad'} onChangeText={setAnswer} />
      <Button label="Vérifier" disabled={!sceneAnswer(answer)} onPress={() => {
        if (submitted.current) return;
        submitted.current = true;
        const now = new Date();
        const correct = sceneMatches(scene, answer);
        try {
          change((current) => reviewScene(current, scene.id, answer, Math.min(86400000, +now - began.current), now));
          setResult(correct);
          void playFeedback(correct ? 'success' : 'error', { vibration: data.preferences.training?.vibration ?? true, sound: habitOptions(data).sound }, true)
            .catch(() => console.warn('Le retour sensoriel Z99 a échoué.'));
        } catch { submitted.current = false; setMessage('Réponse non enregistrée.'); }
      }} />
    </> : <Notice><Copy kind="heading" tone={result ? 'success' : 'error'}>{result ? 'Correct' : 'À revoir'}</Copy>
      <Copy>{scene.original}</Copy><Copy kind="muted">{scene.digits}</Copy></Notice>}
    <Button label="Revenir à la fiche" variant="plain" onPress={() => setRecalling(false)} />
    {!!message && <Copy kind="warning">{message}</Copy>}
  </Screen>;
  const parts = sceneParts(scene.digits);
  return <Screen>
    <SectionHeader title={scene.title} action={<Button label="Modifier" icon={Pencil} variant="plain" onPress={() => { setDraft(scene); setEditing(true); }} />} />
    <Copy kind="hero">{scene.original}</Copy>
    <Copy kind="muted">{states[state.status]} · {scene.digits.length} chiffres{scene.format ? ' · ' + scene.format : ''}</Copy>
    {scene.note && <Disclosure title="Note"><Copy>{scene.note}</Copy></Disclosure>}
    {state.changed.length > 0 && <Notice>
      <Copy kind="warning">Des éléments PAO ont changé. L’ancienne image est conservée.</Copy>
      <Button label="Confirmer l’actualisation" variant="secondary" disabled={state.missing.length > 0} onPress={() => {
        Alert.alert('Actualiser l’image mentale ?', 'Les descriptions et l’historique sont conservés. Une nouvelle révision commencera.',
          [{ text: 'Annuler', style: 'cancel' }, { text: 'Actualiser', onPress: () => change((current) => refreshScene(current, scene.id)) }]);
      }} />
    </Notice>}
    {state.status !== 'construction' && <Button label="Se rappeler la suite" icon={Play} onPress={() => {
      setAnswer(''); setResult(undefined); setMessage(''); submitted.current = false; began.current = Date.now(); setRecalling(true);
    }} />}
    {scene.card && <ListItem title="Prochaine révision" icon={CalendarClock}
      value={Date.parse(scene.card.due) <= Date.now() ? 'Due' : new Date(scene.card.due).toLocaleString('fr-FR')} />}
    {scene.descriptions.map((description, group) => <Notice key={group}>
      <SectionHeader title={'Scène ' + (group + 1)} />
      {parts.slice(group * 3, group * 3 + 3).map((part, index) => {
        const position = group * 3 + index;
        const missing = state.current[position] === null;
        const changed = state.changed.includes(position);
        return <ListItem key={position} icon={fieldIcons[part.field]} tone={part.field}
          title={labels[part.field] + ' · ' + part.pair + (part.padded ? ' → ' + part.number : '')}
          value={changed ? (scene.snapshot[position] ?? '—') + ' → ' + (state.current[position] ?? 'À créer')
            : state.current[position] ?? 'À créer'}
          onPress={missing ? () => router.push({ pathname: '/association/[number]', params: { number: part.number, scene: scene.id } }) : undefined} />;
      })}
      {!!description && <Copy>{description}</Copy>}
    </Notice>)}
    {scene.digits.length % 2 !== 0 && <Copy kind="muted">Le 0 de remplissage sert à l’image. Il ne fait pas partie de la réponse.</Copy>}
    {scene.reviews.length > 0 && <Disclosure title="Historique de rappel" value={String(scene.reviews.length)}>
      {scene.reviews.slice(-12).reverse().map((review, index) => <ListItem key={index} icon={CalendarClock}
        title={new Date(review.at).toLocaleString('fr-FR')} value={review.correct ? 'Correct' : 'À revoir'} />)}
    </Disclosure>}
    <Button label="Supprimer l’information" variant="plain" tone="error" onPress={() => Alert.alert('Supprimer cette information ?',
      'Ses scènes et ses révisions seront supprimées de cet appareil.', [{ text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => {
          change((current) => ({ ...current, scenes: current.scenes?.filter((item) => item.id !== scene.id) }));
          router.dismissTo('/scenes');
        } }])} />
  </Screen>;
}
