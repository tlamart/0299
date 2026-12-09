import { useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Linking, Platform, Text, View } from 'react-native';
import { Activity, CalendarClock, Check, Play, Target, Timer, Trophy } from '../components/icons';
import { Button, Chip, Copy, Disclosure, Input, ListItem, Notice, Row, Screen, SectionHeader, StatTile, SwitchRow, usePalette } from '../components/ui';
import { allowReminders, syncReminders } from '../components/reminders';
import { playFeedback, soundEffects, type Effect } from '../components/sensory';
import { usePao } from '../db/pao';
import { habitCalendar, habitOptions, paceAdvice, routines, weeklyHabit } from '../pao/habit';
import { InterfacePreferences } from '../components/training-preferences';
import { trainingOptions } from '../pao/training';
import { localDay } from '../pao/types';
import { router } from 'expo-router';

const effects: Record<Effect, string> = { success: 'Réussite', error: 'Erreur', hard: 'Difficulté', mastery: 'Maîtrise', record: 'Record', milestone: 'Palier' };
const percent = (value: number | null) => value === null ? '—' : Math.round(value * 100) + ' %';
const seconds = (value: number | null) => value === null ? '—' : (value / 1000).toFixed(1) + ' s';

export default function Habits() {
  const { data, change } = usePao();
  const colors = usePalette();
  const settings = habitOptions(data);
  const interfaceSettings = trainingOptions(data.preferences.training);
  const now = new Date();
  const calendar = habitCalendar(data, now);
  const week = weeklyHabit(data, now);
  const pace = paceAdvice(data, now, week);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [hour, setHour] = useState(String(settings.hour).padStart(2, '0'));
  const [minute, setMinute] = useState(String(settings.minute).padStart(2, '0'));
  const [routine, setRoutine] = useState(settings.routine);
  const samplePosition = useRef(new Animated.Value(0)).current;
  const [sample, setSample] = useState<Effect>();

  async function testFeedback(effect: Effect) {
    setSample(effect);
    setMessage('');
    const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
    if (interfaceSettings.motion && !reduceMotion) {
      samplePosition.stopAnimation();
      samplePosition.setValue(0);
      const positions = effect === 'error' ? [-6, 6, -3, 0] : [effect === 'hard' ? 3 : -7, 0];
      Animated.sequence(positions.map((toValue) => Animated.timing(samplePosition, {
        toValue, duration: 85, useNativeDriver: true,
      }))).start();
    }
    if (Platform.OS !== 'android' || (!interfaceSettings.vibration && !settings.sound)) return;
    try {
      await playFeedback(effect, { vibration: interfaceSettings.vibration, sound: settings.sound }, true);
    } catch { setMessage('Le retour sensoriel n’a pas pu être joué sur cet appareil.'); }
  }

  async function apply(enabled: boolean) {
    if (busy) return;
    if (!/^\d{1,2}$/.test(hour) || +hour > 23 || !/^\d{1,2}$/.test(minute) || +minute > 59) {
      setMessage('Choisis une heure entre 00:00 et 23:59.'); return;
    }
    setBusy(true);
    try {
      if (enabled && !await allowReminders()) { setMessage('Autorise les notifications dans les réglages Android.'); return; }
      let updated = data;
      change((current) => updated = { ...current, preferences: {
        ...current.preferences, habit: { ...habitOptions(current), enabled, hour: +hour, minute: +minute, routine: routine.trim() },
      } });
      await syncReminders(updated);
      setMessage(enabled ? 'Rappel enregistré.' : 'Rappel désactivé. Routine et heure enregistrées.');
    } catch { setMessage('Impossible de planifier le rappel.'); }
    finally { setBusy(false); }
  }

  return <Screen>
    <Notice><Row>
      <StatTile label="Série actuelle" value={calendar.current} icon={Activity} />
      <StatTile label="Record" value={calendar.record} icon={Trophy} />
      <StatTile label="Jours actifs" value={calendar.active.size} icon={Check} />
    </Row></Notice>
    <Button label="5 rappels express" icon={Play} onPress={() => router.push({ pathname: '/entrainement', params: { express: '1' } })} />
    <SectionHeader title="Régularité" />
    <Notice>
      <Row>{Array.from({ length: 28 }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 27 + index, 12);
        const key = localDay(date);
        const active = calendar.active.has(key);
        const protectedDay = calendar.protectedDays.has(key);
        return <View key={key} accessible accessibilityLabel={key + ', ' + (active ? 'travaillé' : protectedDay ? 'protégé' : 'sans rappel')}
          style={{ width: 36, height: 29, borderWidth: 1, borderRadius: 6, borderColor: active ? colors.primary : protectedDay ? colors.warning : colors.outline, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: active ? colors.primary : protectedDay ? colors.warning : colors.muted }}>{date.getDate()}{active ? ' ✓' : protectedDay ? ' J' : ''}</Text>
        </View>;
      })}</Row>
      <Copy kind="muted">✓ Travaillé · J Protégé</Copy>
      {calendar.pending && <Copy kind="muted">Un joker peut couvrir hier après ton prochain rappel.</Copy>}
      <ListItem icon={Target} title="Palier de pratique" value={calendar.active.size >= 30 ? '30 jours atteints' :
        calendar.active.size + '/' + (calendar.active.size < 7 ? 7 : 30) + ' jours'} />
    </Notice>
    <SectionHeader title="Sept derniers jours" />
    <Notice>
      <Row><StatTile icon={CalendarClock} label="Jours actifs" value={week.days} />
        <StatTile icon={Timer} label="Pratique mesurée" value={seconds(week.ms)} />
        <StatTile icon={Activity} label="Rappels" value={week.recalls} /></Row>
      <ListItem title="Créées / mémorisées / automatisées" value={[week.created, week.memorized, week.automatic].join(' / ')} />
      <Disclosure title="Personne · rappel direct planifié">
        <ListItem title="Précision · avant → maintenant" value={percent(week.before.accuracy) + ' → ' + percent(week.current.accuracy)} />
        <ListItem title="Temps réussi · avant → maintenant" value={seconds(week.before.speed) + ' → ' + seconds(week.current.speed)} />
      </Disclosure>
      {pace !== undefined && <ListItem icon={Target} title="Rythme conseillé" value={pace + ' création(s) / jour'} />}
    </Notice>
    <Disclosure title="Routine et rappel local" value={settings.enabled ? settings.hour + ' h ' + String(settings.minute).padStart(2, '0') : 'Désactivé'}>
      <Row>{routines.map((item) => <Chip key={item} title={item} active={routine === item} onPress={() => setRoutine(item)} />)}</Row>
      <Input label="Routine personnelle" value={routine} maxLength={70} onChangeText={setRoutine} />
      <Row><Input label="Heure" value={hour} maxLength={2} keyboardType="number-pad" onChangeText={setHour} />
        <Input label="Minute" value={minute} maxLength={2} keyboardType="number-pad" onChangeText={setMinute} /></Row>
      <Button label="Activer et enregistrer le rappel" disabled={busy || Platform.OS !== 'android'} onPress={() => void apply(true)} />
      <Button label={settings.enabled ? 'Désactiver le rappel' : 'Enregistrer la routine seule'} variant="secondary" disabled={busy} onPress={() => void apply(false)} />
      {Platform.OS === 'android' && <Button label="Réglages Android" variant="plain" onPress={() => void Linking.openSettings()} />}
    </Disclosure>
    <Disclosure title="Retours et test">
      <InterfacePreferences options={interfaceSettings} onChange={(patch) => change((current) => ({
        ...current, preferences: { ...current.preferences, training: { ...trainingOptions(current.preferences.training), ...patch } },
      }))} />
      <SwitchRow title="Effets sonores" value={settings.sound} onChange={(sound) => change((current) => ({
        ...current, preferences: { ...current.preferences, habit: { ...habitOptions(current), sound } },
      }))} />
      {sample && <Animated.View accessibilityLiveRegion="polite" style={{ transform: [{ translateX: samplePosition }] }}>
        <Copy tone={sample === 'error' ? 'error' : sample === 'hard' ? 'warning' : 'success'}>{effects[sample]}</Copy>
      </Animated.View>}
      <Row>{(Object.keys(soundEffects) as Effect[]).map((effect) => <Button key={effect} label={effects[effect]} variant="secondary"
        onPress={() => void testFeedback(effect)} />)}</Row>
    </Disclosure>
    {!!message && <View accessibilityLiveRegion="polite"><Copy kind="muted">{message}</Copy></View>}
  </Screen>;
}
