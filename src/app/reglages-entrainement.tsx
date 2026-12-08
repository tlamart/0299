import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Activity, ArrowDown, ArrowRight, Hash, Layers, LayoutGrid, Save, ScanEye, Shuffle, Sparkles, Timer, X, fieldIcons } from '../components/icons';
import { Button, Chip, Copy, Disclosure, Glyph, IconButton, Input, ListItem, Notice, Row, Rule, Screen, SectionHeader, usePalette } from '../components/ui';
import { durationLabel, InterfacePreferences, noveltyLabels, orderLabels, scopeLabels } from '../components/training-preferences';
import { modalScrim } from '../components/theme';
import { usePao } from '../db/pao';
import { exerciseLabels, exerciseTypes, trainingOptions, type ExerciseType, type TrainingOptions } from '../pao/training';
import { fields, labels } from '../pao/types';

const selectors = {
  duration: { icon: Timer, title: 'Durée' },
  types: { icon: Activity, title: 'Exercices' },
  order: { icon: Shuffle, title: 'Ordre' },
  novelty: { icon: Sparkles, title: 'Nouveautés' },
  scope: { icon: LayoutGrid, title: 'Périmètre' },
};

export default function TrainingSettings() {
  const { data, change } = usePao();
  const colors = usePalette();
  const [options, setOptions] = useState(() => trainingOptions(data.preferences.training));
  const [selection, setSelection] = useState(options.selection.join(', '));
  const [selector, setSelector] = useState<keyof typeof selectors>();
  const selected = selection.split(/[\s,;]+/).filter(Boolean);
  const invalid = !options.types.length || (options.scope === 'selection' && (!selected.length || selected.some((n) => !/^\d{2}$/.test(n)))) ||
    (options.scope === 'decades' && !options.decades.length);
  const set = <K extends keyof TrainingOptions>(key: K, value: TrainingOptions[K]) => setOptions((current) => ({ ...current, [key]: value }));
  const toggle = (type: ExerciseType) => setOptions((current) => ({
    ...current, types: current.types.includes(type) ? current.types.filter((item) => item !== type) : [...current.types, type],
  }));
  const values = {
    duration: durationLabel(options.duration), types: `${options.types.length}/${exerciseTypes.length}`, order: orderLabels[options.order],
    novelty: noveltyLabels[options.novelty], scope: scopeLabels[options.scope],
  };
  const dismiss = () => setSelector(undefined);

  return <Screen>
    <Notice style={{ gap: 0 }}>
      {(Object.keys(selectors) as (keyof typeof selectors)[]).map((key, index) => <View key={key}>
        {index > 0 && <Rule />}
        <ListItem {...selectors[key]} value={values[key]} onPress={() => setSelector(key)} />
      </View>)}
    </Notice>
    <Disclosure title="Interface" icon={LayoutGrid}>
      <InterfacePreferences options={options} onChange={(patch) => setOptions((current) => ({ ...current, ...patch }))} />
    </Disclosure>
    {invalid && <Copy kind="warning">Choisis un exercice et un périmètre valide.</Copy>}
    <Button label="Enregistrer" icon={Save} disabled={invalid} onPress={() => {
      change((current) => ({ ...current, preferences: {
        ...current.preferences, training: trainingOptions({ ...options, selection: selected }),
      } }));
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }} />
    <Modal visible={selector !== undefined} transparent animationType="none" onRequestClose={dismiss}>
      <SafeAreaView style={s.modal} edges={['top', 'left', 'right', 'bottom']}>
        <View accessibilityViewIsModal importantForAccessibility="yes" style={[s.sheet, { backgroundColor: colors.background }]}>
          <SectionHeader title={selector ? selectors[selector].title : ''} action={<IconButton icon={X} label="Fermer le sélecteur" onPress={dismiss} />} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingVertical: 4 }}>
            {selector === 'duration' && <Row>{([5, 10, 20, 0] as const).map((value) =>
              <Chip key={value} title={durationLabel(value)} active={options.duration === value} onPress={() => set('duration', value)} />)}</Row>}
            {selector === 'types' && <>
              {(['forward', 'reverse'] as const).map((direction) => <View key={direction} style={{ gap: 8 }}>
                <Row><Glyph icon={direction === 'forward' ? ArrowRight : ArrowDown} /><Copy kind="heading">
                  {direction === 'forward' ? 'Rappel direct' : 'Rappel inverse'}</Copy></Row>
                <Row>{fields.map((field) => {
                  const type = `${direction}-${field}` as const;
                  return <Chip key={type} title={labels[field]} icon={fieldIcons[field]} tone={field}
                    active={options.types.includes(type)} onPress={() => toggle(type)} />;
                })}</Row>
              </View>)}
              <Rule />
              <Row>{(['encode', 'decode', 'sequence', 'recognition'] as const).map((type) =>
                <Chip key={type} title={exerciseLabels[type]} active={options.types.includes(type)}
                  icon={type === 'recognition' ? ScanEye : type === 'sequence' ? Hash : Layers} onPress={() => toggle(type)} />)}</Row>
              {options.types.includes('sequence') && <Row>{([2, 3] as const).map((value) =>
                <Chip key={value} title={`${value * 6} chiffres`} active={options.sequenceLength === value}
                  onPress={() => set('sequenceLength', value)} />)}</Row>}
            </>}
            {selector === 'order' && <Row>{(Object.entries(orderLabels) as [TrainingOptions['order'], string][]).map(([value, title]) =>
              <Chip key={value} title={title} icon={value === 'random' ? Shuffle : undefined}
                active={options.order === value} onPress={() => set('order', value)} />)}</Row>}
            {selector === 'novelty' && <>
              <Row>{(Object.entries(noveltyLabels) as [TrainingOptions['novelty'], string][]).map(([value, title]) =>
                <Chip key={value} title={title} active={options.novelty === value} onPress={() => set('novelty', value)} />)}</Row>
              {options.novelty === 'adaptive' && <Input label="Maximum par session (0 = sans limite)" keyboardType="number-pad"
                value={String(options.limit)} onChangeText={(text) => set('limit', Math.min(100, Number(text.replace(/\D/g, ''))))} />}
            </>}
            {selector === 'scope' && <>
              <Row>{(Object.entries(scopeLabels) as [TrainingOptions['scope'], string][]).map(([value, title]) =>
                <Chip key={value} title={title} active={options.scope === value} onPress={() => set('scope', value)} />)}</Row>
              {options.scope === 'decades' && <Row>{[...'0123456789'].map((digit) => <Chip key={digit} title={`${digit}0–${digit}9`}
                active={options.decades.includes(digit)} onPress={() => set('decades', options.decades.includes(digit)
                  ? options.decades.filter((other) => digit !== other) : [...options.decades, digit])} />)}</Row>}
              {options.scope === 'selection' && <Input label="Nombres à deux chiffres, séparés par des espaces" value={selection}
                onChangeText={setSelection} />}
            </>}
          </ScrollView>
          <Button label="Valider le choix" onPress={dismiss} />
        </View>
      </SafeAreaView>
    </Modal>
  </Screen>;
}

const s = StyleSheet.create({
  modal: { flex: 1, justifyContent: 'flex-end', backgroundColor: modalScrim },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12 },
});
