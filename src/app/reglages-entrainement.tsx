import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Chip, Copy, Input, Row, Screen } from '../components/ui';
import { usePao } from '../db/pao';
import { exerciseLabels, exerciseTypes, trainingOptions, type TrainingOptions } from '../pao/training';

export default function TrainingSettings() {
  const { data, change } = usePao();
  const [options, setOptions] = useState(() => trainingOptions(data.preferences.training));
  const [selection, setSelection] = useState(options.selection.join(', '));
  const selected = selection.split(/[\s,;]+/).filter(Boolean);
  const invalid = !options.types.length || (options.scope === 'selection' && (!selected.length || selected.some((n) => !/^\d{2}$/.test(n)))) ||
    (options.scope === 'decades' && !options.decades.length);
  const set = <K extends keyof TrainingOptions>(key: K, value: TrainingOptions[K]) => setOptions((current) => ({ ...current, [key]: value }));

  return <Screen>
    <Copy kind="heading">Durée cible</Copy>
    <Row>{([5, 10, 20, 0] as const).map((value) => <Chip key={value} title={value ? `${value} min` : 'Sans limite'}
      active={options.duration === value} onPress={() => set('duration', value)} />)}</Row>
    <Copy kind="heading">Exercices</Copy>
    <Row>{exerciseTypes.map((type) => <Chip key={type} title={exerciseLabels[type]} active={options.types.includes(type)}
      onPress={() => set('types', options.types.includes(type) ? options.types.filter((item) => item !== type) : [...options.types, type])} />)}</Row>
    {options.types.includes('sequence') && <Row>{([2, 3] as const).map((value) =>
      <Chip key={value} title={`Suite de ${value * 6} chiffres`} active={options.sequenceLength === value}
        onPress={() => set('sequenceLength', value)} />)}</Row>}
    <Copy kind="heading">Ordre</Copy>
    <Row>{([['adaptive', 'Adaptatif'], ['random', 'Aléatoire'], ['numeric', 'Numérique'], ['type', 'Par exercice']] as const)
      .map(([value, label]) => <Chip key={value} title={label} active={options.order === value} onPress={() => set('order', value)} />)}</Row>
    <Copy kind="heading">Nouvelles associations</Copy>
    <Row>{([['all', 'Toutes'], ['adaptive', 'Introduction adaptative'], ['reviews', 'Révisions uniquement']] as const)
      .map(([value, label]) => <Chip key={value} title={label} active={options.novelty === value} onPress={() => set('novelty', value)} />)}</Row>
    {options.novelty === 'adaptive' && <Input label="Maximum par session (0 = sans limite)" keyboardType="number-pad"
      value={String(options.limit)} onChangeText={(text) => set('limit', Math.min(100, Number(text.replace(/\D/g, ''))))} />}
    <Copy kind="heading">Périmètre</Copy>
    <Row>{([['all', 'Toutes'], ['decades', 'Dizaines'], ['selection', 'Sélection'], ['difficult', 'Difficiles'], ['new', 'Nouvelles']] as const)
      .map(([value, label]) => <Chip key={value} title={label} active={options.scope === value} onPress={() => set('scope', value)} />)}</Row>
    {options.scope === 'decades' && <Row>{[...'0123456789'].map((digit) => <Chip key={digit} title={`${digit}0–${digit}9`}
      active={options.decades.includes(digit)} onPress={() => set('decades', options.decades.includes(digit)
        ? options.decades.filter((other) => digit !== other) : [...options.decades, digit])} />)}</Row>}
    {options.scope === 'selection' && <Input label="Nombres à deux chiffres séparés par des espaces" value={selection}
      onChangeText={setSelection} />}
    <Copy kind="heading">Interface</Copy>
    <Row>{([['system', 'Système'], ['light', 'Clair'], ['dark', 'Sombre']] as const).map(([value, label]) =>
      <Chip key={value} title={label} active={options.theme === value} onPress={() => set('theme', value)} />)}</Row>
    <Row>
      <Chip title="Animations" active={options.motion} onPress={() => set('motion', !options.motion)} />
      <Chip title="Vibrations" active={options.vibration} onPress={() => set('vibration', !options.vibration)} />
    </Row>
    {invalid && <Copy kind="warning">Choisis au moins un exercice et renseigne le périmètre sélectionné.</Copy>}
    <Button label="Enregistrer" disabled={invalid} onPress={() => {
      change((current) => ({ ...current, preferences: {
        ...current.preferences, training: trainingOptions({ ...options, selection: selected }),
      } }));
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }} />
  </Screen>;
}
