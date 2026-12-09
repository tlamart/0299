import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { StorageAccessFramework } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { Activity, BookOpen, Download, Info, Palette, Plus, Save, Share2, SlidersHorizontal, Upload } from '../components/icons';
import { Button, Chip, Copy, Disclosure, Input, ListItem, Notice, Row, Rule, Screen, SectionHeader } from '../components/ui';
import { InterfacePreferences } from '../components/training-preferences';
import { trainingOptions } from '../pao/training';
import { usePao } from '../db/pao';
import { backupLimit, decodeBackup, encodeBackup, preferenceRanges } from '../pao/backup';
import { availableCategory, categories } from '../pao/suggestions';
import { complete, type Preferences } from '../pao/types';

const settings: Record<Exclude<keyof typeof preferenceRanges, 'minutes' | 'newPerDay'>, string> = {
  fastSeconds: 'Seuil de rapidité (s)',
  pauseDays: 'Reprise après (jours)',
  dailyGoal: 'Objectif quotidien',
  weeklyGoal: 'Objectif hebdomadaire',
};

const backupName = (prefix: string) => `pao-${prefix}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;

export default function Settings() {
  const { data, change, restore } = usePao();
  const db = useSQLiteContext();
  const readCounter = () => db.getFirstSync<{ value: number }>('SELECT value FROM installation_check WHERE id = 1')!.value;
  const [counter, setCounter] = useState(readCounter);
  const [draft, setDraft] = useState(() => Object.fromEntries(
    Object.keys(settings).map((key) => [key, String(data.preferences[key as keyof typeof settings])]),
  ));
  const [category, setCategory] = useState(() => availableCategory(data.preferences.category));
  const [busy, setBusy] = useState(false);
  const action = useRef(false);
  const [message, setMessage] = useState('');
  const [incoming, setIncoming] = useState<ReturnType<typeof decodeBackup>>();
  const recovery = new Directory(Paths.document, 'pao-restauration');

  function saveSettings() {
    const next: Preferences = { ...data.preferences, category };
    for (const field of Object.keys(settings) as (keyof typeof settings)[]) {
      const [min, max] = preferenceRanges[field];
      const value = Number(draft[field]);
      if (!draft[field]?.trim() || !Number.isInteger(value) || value < min || value > max) {
        setMessage(`${settings[field]} : saisis un entier entre ${min} et ${max}.`);
        return;
      }
      next[field] = value;
    }
    change((current) => ({ ...current, preferences: next }));
    setMessage('Préférences enregistrées.');
  }

  async function run(work: () => Promise<void>) {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setMessage('');
    try { await work(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'L’opération a échoué.'); }
    finally { action.current = false; setBusy(false); }
  }

  function shareFile(file: File) {
    return Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Partager la sauvegarde Z99' });
  }

  function shareCurrent() {
    return run(async () => {
      if (!await Sharing.isAvailableAsync()) throw new Error('Partage indisponible sur cet appareil.');
      const file = new File(Paths.cache, backupName('sauvegarde'));
      file.create();
      file.write(encodeBackup(data, readCounter()));
      await shareFile(file);
    });
  }

  function writeExternal() {
    return run(async () => {
      const result = await StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!result.granted) return;
      const filename = backupName('sauvegarde');
      const uri = await StorageAccessFramework.createFileAsync(result.directoryUri, filename.slice(0, -5), 'application/json');
      await StorageAccessFramework.writeAsStringAsync(uri, encodeBackup(data, readCounter()));
      setMessage('Sauvegarde enregistrée dans le dossier choisi.');
    });
  }

  function pickBackup() {
    setIncoming(undefined);
    return run(async () => {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = new File(result.assets[0].uri);
      if (file.size > backupLimit) throw new Error('Ce fichier dépasse la limite de restauration de 12 Mio.');
      setIncoming(decodeBackup(await file.text()));
    });
  }

  function confirmRestore() {
    if (!incoming) return;
    Alert.alert('Restaurer cette sauvegarde ?', 'Les données actuelles seront remplacées. Une copie de secours sera d’abord enregistrée sur ce téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Sauvegarder et remplacer', style: 'destructive', onPress: () => void run(async () => {
        recovery.create({ idempotent: true, intermediates: true });
        const file = new File(recovery, backupName('avant-restauration'));
        file.create();
        file.write(encodeBackup(data, readCounter()));
        restore(incoming.data, incoming.installation);
        setCounter(incoming.installation);
        setDraft(Object.fromEntries(Object.keys(settings)
          .map((key) => [key, String(incoming.data.preferences[key as keyof typeof settings])])));
        setCategory(availableCategory(incoming.data.preferences.category));
        setIncoming(undefined);
        setMessage('Sauvegarde restaurée. La copie de secours peut être partagée ci-dessous.');
      }) },
    ]);
  }

  function shareRecovery() {
    return run(async () => {
      if (!await Sharing.isAvailableAsync()) throw new Error('Partage indisponible sur cet appareil.');
      if (!recovery.exists) throw new Error('Aucune copie avant restauration sur ce téléphone.');
      const file = recovery.list().filter((item): item is File => item instanceof File && item.name.endsWith('.json'))
        .sort((left, right) => right.name.localeCompare(left.name)).at(0);
      if (!file) throw new Error('Aucune copie avant restauration sur ce téléphone.');
      await shareFile(file);
    });
  }

  return <Screen>
    <Notice style={{ gap: 0 }}>
      <ListItem title="Entraînement" icon={SlidersHorizontal} onPress={() => router.push('/reglages-entrainement')} />
      <Rule />
      <Disclosure title="Interface" icon={Palette}>
        <InterfacePreferences options={trainingOptions(data.preferences.training)} onChange={(patch) =>
          change((current) => ({ ...current, preferences: {
            ...current.preferences, training: { ...trainingOptions(current.preferences.training), ...patch },
          } }))} />
      </Disclosure>
      <Rule />
      <Disclosure title="Apprentissage avancé" icon={Activity}>
        {Object.entries(settings).map(([key, label]) => {
          const [min, max] = preferenceRanges[key as keyof typeof settings];
          return <View key={key} style={{ gap: 4 }}>
            <Input label={label} value={draft[key]} keyboardType="number-pad" maxLength={3}
              onChangeText={(text) => setDraft({ ...draft, [key]: text.replace(/\D/g, '') })} />
            <Copy kind="muted">{min} à {max}{min === 0 ? ' · 0 désactive l’objectif' : ''}</Copy>
          </View>;
        })}
        <Copy kind="heading">Univers de suggestions</Copy>
        <Row>
          <Chip title="Tous" active={!category} onPress={() => setCategory('')} />
          {categories.map((item) => <Chip key={item} title={item} active={category === item}
            onPress={() => setCategory(item)} />)}
        </Row>
        <Button label="Enregistrer" icon={Save} onPress={saveSettings} />
      </Disclosure>
    </Notice>
    <SectionHeader title="Sauvegardes" />
    {!!data.scenes?.length && <Copy kind="warning">Les sauvegardes et partages incluent tes informations personnelles.</Copy>}
    <Notice style={{ gap: 0 }}>
      <ListItem title="Exporter une sauvegarde" icon={Download} onPress={writeExternal} disabled={busy} plain />
      <Rule />
      <ListItem title="Partager" icon={Share2} onPress={shareCurrent} disabled={busy} plain />
      <Rule />
      <ListItem title="Restaurer" icon={Upload} onPress={pickBackup} disabled={busy} />
      {recovery.exists && <ListItem title="Partager la copie de secours" icon={Share2} onPress={shareRecovery} disabled={busy} plain />}
    </Notice>
    {incoming && <Notice>
      <Copy>{Object.values(incoming.data.entries).filter(complete).length} associations · {incoming.data.reviews.length} rappels</Copy>
      <Button label="Vérifier et restaurer" icon={Upload} onPress={confirmRestore} disabled={busy} />
      <Button label="Annuler" variant="plain" onPress={() => setIncoming(undefined)} disabled={busy} />
    </Notice>}
    {!!message && <View accessibilityLiveRegion="polite"><Copy kind="muted">{message}</Copy></View>}
    <SectionHeader title="Aide et à propos" />
    <Notice style={{ gap: 0 }}>
      <ListItem title="Comprendre le PAO" icon={BookOpen} onPress={() => router.push('/introduction')} />
      <ListItem title="Z99" icon={Info} value={Constants.expoConfig?.version} />
      <Disclosure title="Diagnostic de mise à jour" value={String(counter)}>
        <Button label="Incrémenter le compteur" variant="secondary" icon={Plus} onPress={() => {
          db.runSync('UPDATE installation_check SET value = value + 1 WHERE id = 1');
          setCounter(readCounter());
        }} />
      </Disclosure>
    </Notice>
  </Screen>;
}
