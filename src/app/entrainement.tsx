import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, View, useWindowDimensions } from 'react-native';
import { playFeedback } from '../components/sensory';
import { activeDays, habitOptions } from '../pao/habit';
import { Button, Copy, Disclosure, EmptyState, Glyph, IconButton, ListItem, Notice, Progress, Row, Screen, StatTile, type Tone } from '../components/ui';
import { Activity, ArrowRight, Check, Eye, EyeOff, Flag, Hash, Info, Layers, LayoutGrid, Play, Plus, RotateCcw,
  SlidersHorizontal, Target, Timer, Trophy, Zap, fieldIcons } from '../components/icons';
import { numeral } from '../components/theme';
import { usePao } from '../db/pao';
import { encountered, feedbackEnabled, nextQuestion, questionLabel, recordAnswer, trainingOptions, type Answer, type Question, type Target as TrainingTarget } from '../pao/training';
import { advanceDaily, dailyDay, nextDailyQuestion, type DailyTraining } from '../pao/daily';
import { mastery } from '../pao/collection';
import { cueKey, localDay, ratings, type PaoData, type Rating } from '../pao/types';

const grades = {
  1: { label: 'À revoir', icon: RotateCcw, tone: 'error' },
  2: { label: 'Difficile', icon: Activity, tone: 'warning' },
  3: { label: 'Bien', icon: Check, tone: 'success' },
  4: { label: 'Facile', icon: Zap, tone: 'primary' },
} as const;
const exerciseHelp = {
  encode: 'Prends la personne de la première paire, l’action de la deuxième et l’objet de la troisième.',
  decode: 'Retrouve les deux chiffres de chaque élément dans l’ordre personne, action, objet.',
  sequence: 'Mémorise la suite par groupes de six, puis masque-la avant de la restituer mentalement.',
  recognition: 'Choisis l’élément PAO qui correspond au nombre.',
};

const time = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

export default function Training() {
  const { target: raw, daily: step, day, express: expressParam } = useLocalSearchParams<{ target?: string; daily?: string; day?: string; express?: string }>();
  const target: TrainingTarget | undefined = raw === 'difficult' || raw === 'unmastered' ? raw : raw?.split(',').filter((n) => /^\d{2}$/.test(n));
  const { data, change } = usePao();
  const options = trainingOptions(data.preferences.training);
  const express = expressParam === '1';
  const [daily] = useState<{ phase: DailyTraining; day: string } | undefined>(() =>
    step === 'review' || step === 'learn' ? { phase: step, day: dailyDay(day) ?? localDay(new Date()) } : undefined);
  const [extended, setExtended] = useState(false);
  const pick = (current: PaoData, answers: Answer[], prolong = extended) => {
    const now = new Date();
    return daily ? nextDailyQuestion(current, options, answers, now, daily, prolong)
      : nextQuestion(current, express ? { ...options, order: 'adaptive', novelty: 'all', scope: 'all',
        duration: 0, types: ['forward-person', 'forward-action', 'forward-object', 'reverse-person', 'reverse-action', 'reverse-object'] } : options, answers, now, target);
  };
  const focused = useIsFocused();
  const { fontScale } = useWindowDimensions();
  const [sessionId] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  const [history, setHistory] = useState<Answer[]>([]);
  const [skip, setSkip] = useState(false);
  const [question, setQuestion] = useState(() => pick(data, []));
  const [revealed, setRevealed] = useState<number>();
  const [feedback, setFeedback] = useState<Rating>();
  const [highlight, setHighlight] = useState('');
  const [summary, setSummary] = useState(false);
  const [systemMotion, setSystemMotion] = useState(false);
  const effects = feedbackEnabled(options, systemMotion);
  const [elapsed, setElapsed] = useState(0);
  const position = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const locked = useRef(false);
  const measured = useRef<number | undefined>(undefined);
  const started = useRef(Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const objective = (express ? 0 : options.duration) * 60_000;
  const reached = !extended && (express ? history.length >= 5 : objective > 0 && elapsed >= objective);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setSystemMotion(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemMotion);
    return () => { mounted = false; subscription.remove(); clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    if (!focused || summary || !question) return;
    let tick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      setElapsed((previous) => previous + now - tick);
      tick = now;
    }, 250);
    return () => clearInterval(interval);
  }, [focused, summary, question]);
  useEffect(() => {
    if (focused && !locked.current && measured.current === undefined) {
      started.current = Date.now();
      setQuestion(pick(data, history));
    }
  // Update the prompt when returning from training settings.
  }, [focused, data.preferences.training]);

  function advance(nextHistory = history, current = data, prolong = extended) {
    const next = pick(current, nextHistory, prolong);
    setQuestion(next);
    if (daily && !next && nextHistory.length) setSummary(true);
    if (effects.motion) {
      fade.setValue(0.55);
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    }
    started.current = Date.now();
    measured.current = undefined;
    setRevealed(undefined);
    setFeedback(undefined);
    setHighlight('');
    setSkip(false);
    locked.current = false;
  }

  function finish() {
    if (!daily) { router.dismissTo('/'); return; }
    try {
      change((current) => advanceDaily(current, daily.phase, daily.day, new Date()));
      router.dismissTo('/quotidien');
    } catch { Alert.alert('Étape non enregistrée', 'Réessaie dans un instant.'); }
  }

  function reveal() {
    if (measured.current !== undefined || locked.current) return;
    measured.current = Math.min(86_400_000, Date.now() - started.current);
    setRevealed(measured.current);
  }

  function grade(rating: Rating, current: Question) {
    if (locked.current) return;
    locked.current = true;
    const ms = measured.current ?? Math.min(86_400_000, Date.now() - started.current);
    const now = new Date();
    const seen = encountered(data);
    const newNumbers = [...new Set(current.cues.map((cue) => cue.number))].filter((number) => !seen.has(number));
    const active = current.mode === 'direct' || current.mode === 'inverse';
    const comparable = active
      ? data.reviews.filter((item) => item.rating >= 3 && cueKey(item) === current.key && !item.obsolete)
      : data.attempts.filter((item) => item.correct && item.mode === current.mode && item.level === current.level);
    const record = rating >= 3 && comparable.length > 0 && comparable.every((item) => ms < item.ms);
    let stored: PaoData = data;
    try {
      change((previous) => {
        stored = recordAnswer(previous, current, rating, ms, now, `${sessionId}:${history.length}`);
        return stored;
      });
    } catch {
      locked.current = false;
      Alert.alert('Résultat non enregistré', 'Réessaie sur cet écran.');
      return;
    }
    const next = [...history, { question: current, rating, ms, newNumbers, record }];
    setHistory(next);
    setFeedback(rating);
    const changes = current.cues.map(({ number }) => [mastery(data, number), mastery(stored, number)] as const);
    const automated = changes.some(([before, after]) => !['automatic', 'operational'].includes(before) &&
      ['automatic', 'operational'].includes(after));
    const mastered = automated || changes.some(([before, after]) => ['empty', 'created', 'learning'].includes(before) &&
      ['memorized', 'automatic', 'operational'].includes(after));
    setHighlight(record ? 'Record personnel' : automated ? 'Association automatisée' :
      mastered ? 'Association mémorisée' : newNumbers.length ? 'Nouvelle association travaillée' : '');
    const sound = habitOptions(data).sound;
    const days = active ? activeDays(stored, now).size : 0;
    const milestone = (days === 7 || days === 30) && activeDays(data, now).size < days;
    const effect = rating === 1 ? 'error' : milestone ? 'milestone' : record ? 'record' : mastered ? 'mastery' : rating === 2 ? 'hard' : 'success';
    if (effects.vibration || sound) void playFeedback(effect, { vibration: effects.vibration, sound }, true)
      .catch(() => console.warn('Le retour sensoriel Z99 a échoué.'));
    if (effects.motion) {
      const value = rating === 1 ? position : scale;
      const steps = rating === 1 ? [-5, 5, -3, 0] : [rating > 2 ? 1.035 : 1.015, 1];
      Animated.sequence(steps.map((toValue) => Animated.timing(value, {
        toValue, duration: 75, useNativeDriver: true,
      }))).start();
    }
    if (rating > 1) timer.current = setTimeout(() => {
      advance(next, stored);
      if (reached || (express && !extended && next.length >= 5)) setSummary(true);
    }, record || mastered ? 550 : 360);
  }

  useEffect(() => {
    if (!summary || !effects.motion) return;
    fade.setValue(0.55);
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  }, [summary, effects.motion, fade]);

  if (summary) {
    const success = history.filter((answer) => answer.rating > 1).length;
    const hard = history.filter((answer) => answer.rating === 2).length;
    let streak = 0;
    let best = 0;
    const totals = new Map<string, { ms: number; count: number }>();
    for (const answer of history) {
      streak = answer.rating > 1 ? streak + 1 : 0;
      best = Math.max(best, streak);
      const group = questionLabel(answer.question) + (answer.question.choices ? ` · ${answer.question.level} choix` : '');
      const total = totals.get(group) ?? { ms: 0, count: 0 };
      totals.set(group, { ms: total.ms + answer.ms, count: total.count + 1 });
    }
    const worked = new Set(history.flatMap((answer) => answer.question.cues.map((cue) => cue.number))).size;
    const fresh = new Set(history.flatMap((answer) => answer.newNumbers)).size;
    const duration = elapsed >= 60_000
      ? `${Math.floor(elapsed / 60_000)} min ${Math.floor(elapsed / 1000) % 60} s`
      : `${Math.floor(elapsed / 1000)} s`;
    return <Screen footer={<>
      <Button label={daily ? 'Prolonger l’entraînement' : 'Continuer'} icon={Play} variant={daily ? 'secondary' : 'primary'}
        onPress={() => {
          setExtended(true);
          setSummary(false);
          if (locked.current || (daily && !question)) advance(history, data, true);
        }} />
      <Button label={daily ? 'Suite du jour' : 'Terminer'} icon={Flag} variant={daily ? 'primary' : 'plain'} onPress={finish} />
    </>}>
      <Copy kind="hero">{reached ? 'Objectif atteint' : 'Bilan de session'}</Copy>
      <Animated.View style={{ opacity: fade }}>
        <Notice style={{ gap: 16 }}>
          <Row>
            <StatTile label="Questions" value={history.length} icon={Hash} />
            <StatTile label="Réussite" value={history.length ? `${Math.round(success * 100 / history.length)} %` : '—'} icon={Check} tone="success" />
          </Row>
          <Row>
            <StatTile label="Durée active" value={duration} icon={Timer} tone="number" />
            <StatTile label="Série maximale" value={best} icon={Zap} tone="action" />
          </Row>
          <Row>
            <StatTile label="Nouvelles" value={fresh} icon={Plus} tone="primary" />
            <StatTile label="Travaillées" value={worked} icon={LayoutGrid} tone="object" />
          </Row>
        </Notice>
        {history.some((answer) => answer.record) && <ListItem title="Record personnel battu" icon={Trophy} tone="action" />}
      </Animated.View>
      {history.length > 0 && <Disclosure title="Détail des réponses" icon={Activity}>
        <Copy kind="muted">{success} réussies, dont {hard} difficiles · {history.length - success} à revoir</Copy>
        {[...totals].map(([label, total]) => <ListItem key={label} title={label} icon={Timer} value={time(total.ms / total.count)} />)}
      </Disclosure>}
    </Screen>;
  }

  const field = question?.cues[0].field;
  const gradeStyle = feedback === undefined ? undefined : grades[feedback];
  const feedbackTone: Tone = feedback !== undefined && feedback >= 3 ? 'success' : gradeStyle?.tone ?? 'muted';
  const compact = fontScale < 1.4;
  const reviewControls = question && !question.choices && (revealed !== undefined || feedback !== undefined);
  const footer = !question ? undefined : <>
    {reviewControls ? <View style={{ gap: 8 }}>
      {([[1, 2], [3, 4]] as const).map((pair) => <Row key={pair[0]} style={{
        flexWrap: 'nowrap', alignItems: 'stretch', flexDirection: compact ? 'row' : 'column',
      }}>
        {pair.map((rating) => <Button key={rating} label={grades[rating].label} icon={grades[rating].icon}
          variant="secondary" tone={grades[rating].tone} disabled={feedback !== undefined}
          style={compact ? { flex: 1, minWidth: 0 } : undefined} onPress={() => grade(rating, question)} />)}
      </Row>)}
    </View> : feedback === undefined && !question.choices && (question.mode === 'sequence' && !skip
      ? <Button label="Masquer et restituer" icon={EyeOff} onPress={() => { started.current = Date.now(); setSkip(true); }} />
      : <Button label="Révéler" icon={Eye} onPress={reveal} />)}
    {feedback === 1
      ? <Button label="Continuer" icon={ArrowRight} onPress={() => { if (reached) setSummary(true); else advance(); }} />
      : <Button label="Bilan" icon={Flag} variant="plain" disabled={feedback !== undefined}
        onPress={() => setSummary(true)} />}
  </>;

  return <Screen footer={fontScale < 1.7 ? footer : undefined}>
    <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
      <Row style={{ flex: 1 }}>
        <Glyph icon={Timer} size={18} />
        <Copy kind="muted">{express && !extended ? Math.min(history.length, 5) + ' / 5 rappels' : objective === 0 ? 'Sans limite' : `${Math.floor(elapsed / 60_000)} / ${options.duration} min`}</Copy>
        <Copy kind="muted">· {history.length} réponses</Copy>
      </Row>
      {daily ? <Copy kind="muted">{daily.phase === 'review' ? 'Révision du jour' : 'Nouvelles associations'}</Copy> :
        <IconButton icon={SlidersHorizontal} label="Réglages d’entraînement" disabled={feedback !== undefined}
          onPress={() => router.push('/reglages-entrainement')} />}
    </Row>
    {objective > 0 && <Progress value={elapsed} total={objective} label="Objectif de durée" animated={effects.motion} />}
    {history.length === 0 && options.order === 'adaptive' && data.reviews.length > 0 &&
      Date.now() - Date.parse(data.reviews.at(-1)!.at) >= data.preferences.pauseDays * 86_400_000 &&
      <ListItem title="Reprise en douceur" icon={Timer} />}
    {question && field ? <>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Row style={{ flex: 1 }}>
          <Glyph icon={question.mode === 'inverse' ? fieldIcons[field] : ['decode', 'sequence'].includes(question.mode) ? Layers : Hash}
            tone={question.mode === 'inverse' ? field : 'number'} />
          <Glyph icon={ArrowRight} size={16} />
          <Glyph icon={question.mode === 'inverse' || question.mode === 'decode' ? Hash
            : question.mode === 'encode' || question.mode === 'sequence' ? Layers : fieldIcons[field]}
            tone={question.mode === 'direct' || question.mode === 'recognition' ? field : 'number'} />
          <Copy kind="muted" style={{ flexShrink: 1 }}>{questionLabel(question)}</Copy>
        </Row>
        {question.mode in exerciseHelp && <IconButton icon={Info} label="Aide pour cet exercice"
          onPress={() => Alert.alert(questionLabel(question), exerciseHelp[question.mode as keyof typeof exerciseHelp])} />}
      </Row>
      <Animated.View style={{ opacity: fade, transform: [{ translateX: position }, { scale }] }}>
        <Notice style={{ paddingVertical: 24 }}>
          <Copy kind="hero" style={/^\d{2}$/.test(question.prompt) ? {
            ...numeral, fontSize: fontScale > 1.4 ? 56 : 76, lineHeight: fontScale > 1.4 ? 66 : 91,
            textAlign: 'center', fontStyle: 'italic',
          } : { textAlign: 'center', fontSize: 28, lineHeight: 36 }}>
            {question.mode === 'sequence' && skip ? 'Restitue la suite' : question.prompt}
          </Copy>
          {(revealed !== undefined || feedback !== undefined) && <View style={{ gap: 6 }}>
            <View accessibilityLiveRegion="polite"><Row style={{ justifyContent: 'center' }}>
              {gradeStyle && <Glyph icon={feedback !== undefined && feedback >= 3 ? Check : gradeStyle.icon} tone={feedbackTone} />}
              <Copy kind="muted" tone={feedbackTone}>{gradeStyle?.label ?? 'Réponse'}</Copy>
            </Row></View>
            <Copy kind="heading" tone={feedback === undefined ? undefined : feedbackTone} style={{ textAlign: 'center' }}>{question.answer}</Copy>
          </View>}
          {highlight !== '' && <Row style={{ justifyContent: 'center' }}>
            <Glyph icon={highlight === 'Record personnel' ? Trophy : Target} size={16} tone="primary" />
            <Copy kind="muted">{highlight}</Copy>
          </Row>}
        </Notice>
      </Animated.View>
      {revealed !== undefined && feedback === undefined && <Row><Glyph icon={Timer} size={16} />
        <Copy kind="muted">{time(revealed)}</Copy></Row>}
      {feedback === undefined && question.choices?.map((choice) =>
        <Button key={choice} label={choice} variant="secondary" onPress={() => grade(choice === question.answer ? 3 : 1, question)} />)}
    </> : <>
      <EmptyState icon={LayoutGrid} title="Aucune question disponible"
        detail={daily ? undefined : 'Vérifie le périmètre et les exercices actifs.'} />
      {daily ? <Button label="Suite du jour" icon={Flag} onPress={finish} /> : <>
        <Button label="Ma collection" icon={LayoutGrid} onPress={() => router.push('/collection')} />
        <Button label="Bilan" icon={Flag} variant="plain" onPress={() => setSummary(true)} />
      </>}
    </>}
    {reached && <ListItem title="Objectif atteint" icon={Target} />}
    {fontScale >= 1.7 && footer}
  </Screen>;
}
