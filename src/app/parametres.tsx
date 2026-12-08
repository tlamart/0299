import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { StorageAccessFramework } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Chip, Copy, Input, Row, Rule, Screen } from '../components/ui';
import { usePao } from '../db/pao';
import { backupLimit, decodeBackup, encodeBackup, preferenceRanges } from '../pao/backup';
import { availableCategory, categories } from '../pao/suggestions';
import { complete, type Preferences } from '../pao/types';

const settings: Record<Exclude<keyof typeof preferenceRanges, 'minutes' | 'newPerDay'>, string> = {
  fastSeconds: 'Seuil de rapidité en secondes',
  pauseDays: 'Jours sans révision avant le mode reprise',
  dailyGoal: 'Objectif de rappels par jour · 0 pour désactiver',
  weeklyGoal: 'Objectif de rappels par semaine · 0 pour désactiver',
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
    for (const [key, [min, max]] of Object.entries(preferenceRanges)) {
      const field = key as keyof typeof settings;
      const value = Number(draft[key]);
      if (!draft[key]?.trim() || !Number.isInteger(value) || value < min || value > max) {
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
    return Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Partager la sauvegarde PAO' });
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
    <Button label="Paramètres d’entraînement" onPress={() => router.push('/reglages-entrainement')} />
    <Button label="Comprendre le PAO" variant="secondary" onPress={() => router.push('/introduction')} />
    {Object.entries(settings).map(([key, label]) => {
      const [min, max] = preferenceRanges[key as keyof typeof settings];
      return <View key={key} style={{ gap: 5 }}>
        <Input label={label} value={draft[key]} keyboardType="number-pad" maxLength={3}
          onChangeText={(text) => setDraft({ ...draft, [key]: text.replace(/\D/g, '') })} />
        <Copy kind="muted">{min} à {max}</Copy>
      </View>;
    })}
    <Copy kind="heading">Univers de suggestions préféré</Copy>
    <Row>
      <Chip title="Tous" active={!category} onPress={() => setCategory('')} />
      {categories.map((item) => <Chip key={item} title={item} active={category === item}
        onPress={() => setCategory(item)} />)}
    </Row>
    <Button label="Enregistrer les préférences" onPress={saveSettings} />
    <Rule />
    <Copy kind="heading">Sauvegarde JSON</Copy>
    <Copy>Enregistre un fichier hors de l’application pour conserver tes associations, révisions et préférences.</Copy>
    <Button label="Enregistrer dans un dossier Android" onPress={writeExternal} disabled={busy} />
    <Button label="Partager la sauvegarde" variant="secondary" onPress={shareCurrent} disabled={busy} />
    <Button label="Choisir un fichier à restaurer" variant="secondary" onPress={pickBackup} disabled={busy} />
    {incoming && <>
      <Copy>Fichier validé · {Object.values(incoming.data.entries).filter(complete).length} associations créées et {incoming.data.reviews.length} rappels.</Copy>
      <Row>
        <Button label="Vérifier et restaurer" onPress={confirmRestore} disabled={busy} />
        <Button label="Annuler" variant="secondary" onPress={() => setIncoming(undefined)} disabled={busy} />
      </Row>
    </>}
    {recovery.exists && <Button label="Partager la dernière copie avant restauration"
      variant="secondary" onPress={shareRecovery} disabled={busy} />}
    {!!message && <Copy kind="muted">{message}</Copy>}
    <Rule />
    <Copy kind="heading">Vérification de mise à jour</Copy>
    <Copy>Z99 {Constants.expoConfig?.version} · Valeur locale {counter}</Copy>
    <Button label="Augmenter la valeur" variant="secondary" onPress={() => {
      db.runSync('UPDATE installation_check SET value = value + 1 WHERE id = 1');
      setCounter(readCounter());
    }} />
  </Screen>;
}
