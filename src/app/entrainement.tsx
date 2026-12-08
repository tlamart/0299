import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, View } from 'react-native';
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { Button, Copy, Notice, Progress, Row, Screen, usePalette } from '../components/ui';
import { usePao } from '../db/pao';
import { encountered, feedbackEnabled, nextQuestion, questionLabel, recordAnswer, trainingOptions, type Answer, type Question, type Target } from '../pao/training';
import { mastery } from '../pao/collection';
import { cueKey, ratings, type PaoData, type Rating } from '../pao/types';

const grades = ['À revoir', 'Difficile', 'Bien', 'Facile'];
const time = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

export default function Training() {
  const { target: raw } = useLocalSearchParams<{ target?: string }>();
  const target: Target | undefined = raw === 'difficult' || raw === 'unmastered' ? raw : raw?.split(',').filter((n) => /^\d{2}$/.test(n));
  const { data, change } = usePao();
  const options = trainingOptions(data.preferences.training);
  const focused = useIsFocused();
  const colors = usePalette();
  const [sessionId] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  const [history, setHistory] = useState<Answer[]>([]);
  const [skip, setSkip] = useState(false);
  const [question, setQuestion] = useState(() => nextQuestion(data, options, [], new Date(), target));
  const [revealed, setRevealed] = useState<number>();
  const [feedback, setFeedback] = useState<Rating>();
  const [highlight, setHighlight] = useState('');
  const [summary, setSummary] = useState(false);
  const [extended, setExtended] = useState(false);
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
  const objective = options.duration * 60_000;
  const reached = objective > 0 && elapsed >= objective && !extended;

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
      setQuestion(nextQuestion(data, options, history, new Date(), target));
    }
  // Update the prompt when returning from training settings.
  }, [focused, data.preferences.training]);

  function advance(nextHistory = history, current = data) {
    setQuestion(nextQuestion(current, options, nextHistory, new Date(), target));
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
    const mastered = current.cues.some(({ number }) => ['empty', 'created', 'learning'].includes(mastery(data, number)) &&
      ['memorized', 'automatic', 'operational'].includes(mastery(stored, number)));
    setHighlight(record ? 'Record personnel' : mastered ? 'Association mémorisée' : newNumbers.length ? 'Nouvelle association travaillée' : '');
    if (effects.vibration) void performAndroidHapticsAsync(
      rating === 1 ? AndroidHaptics.Reject : rating === 2 ? AndroidHaptics.Segment_Tick : AndroidHaptics.Confirm,
    ).catch(() => {});
    if (effects.motion) {
      const value = rating === 1 ? position : scale;
      const steps = rating === 1 ? [-5, 5, -3, 0] : [rating > 2 ? 1.035 : 1.015, 1];
      Animated.sequence(steps.map((toValue) => Animated.timing(value, {
        toValue, duration: 75, useNativeDriver: true,
      }))).start();
    }
    if (rating > 1) timer.current = setTimeout(() => {
      advance(next, stored);
      if (reached) setSummary(true);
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
    return <Screen>
      <Copy kind="hero">{reached ? 'Objectif atteint' : 'Bilan de session'}</Copy>
      <Animated.View style={{ opacity: fade }}><Notice><Copy kind="heading">{history.length} questions · {history.length ? Math.round(success * 100 / history.length) : 0} % réussies</Copy>
        <Copy>{success} réussies, dont {hard} difficiles · {history.length - success} à revoir</Copy>
        <Copy>Durée active · {Math.floor(elapsed / 60_000)} min {Math.floor(elapsed / 1000) % 60} s</Copy>
        <Copy>{new Set(history.flatMap((answer) => answer.newNumbers)).size} nouvelles · {new Set(history.flatMap((answer) =>
          answer.question.cues.map((cue) => cue.number))).size} travaillées</Copy>
        <Copy>Série maximale · {best}</Copy>
        {history.some((answer) => answer.record) && <Copy>Record personnel de vitesse battu</Copy>}
      </Notice></Animated.View>
      {[...totals].map(([label, total]) => <Copy key={label} kind="muted">{label} · {time(total.ms / total.count)}</Copy>)}
      <Button label="Continuer" onPress={() => { setExtended(true); setSummary(false); if (locked.current) advance(); }} />
      <Button label="Fermer la session" variant="secondary" onPress={() => router.dismissTo('/')} />
    </Screen>;
  }

  return <Screen>
    <Row style={{ justifyContent: 'space-between' }}>
      <Copy kind="muted">{history.length} réponses · {objective === 0 ? 'Sans limite' : `${Math.floor(elapsed / 60_000)} / ${options.duration} min`}</Copy>
      <Button label="Réglages" variant="secondary" disabled={feedback !== undefined} onPress={() => router.push('/reglages-entrainement')} />
    </Row>
    {objective > 0 && <Progress value={elapsed} total={objective} label="Objectif de durée" animated={effects.motion} />}
    {history.length === 0 && options.order === 'adaptive' && data.reviews.length > 0 &&
      Date.now() - Date.parse(data.reviews.at(-1)!.at) >= data.preferences.pauseDays * 86_400_000 &&
      <Copy kind="muted">Reprise en douceur · les rappels dus sont favorisés.</Copy>}
    {question ? <>
      <Animated.View style={{ opacity: fade, transform: [{ translateX: position }, { scale }] }}>
        <Notice>
          <Copy kind="muted">{questionLabel(question)}</Copy>
          <Copy kind="hero" style={/^\d{2}$/.test(question.prompt) ? {
            fontSize: 88, lineHeight: 103, fontVariant: ['tabular-nums'], textAlign: 'center', fontStyle: 'italic',
          } : undefined}>{question.mode === 'sequence' && skip ? 'Restitue la suite' : question.prompt}</Copy>
          {feedback !== undefined && <Copy kind="heading" style={{
            color: feedback === 1 ? colors.error : feedback === 2 ? colors.warning : colors.success,
          }}>{feedback === 1 ? '↺ À revoir' : feedback === 2 ? '≈ Difficile' : '✓ Bien joué'}</Copy>}
          {highlight !== '' && <Copy kind="muted">{highlight}</Copy>}
          {feedback !== undefined && feedback > 2 && effects.motion &&
            <Copy style={{ color: colors.success, textAlign: 'center' }}>◆  ·  ◆</Copy>}
          {(revealed !== undefined || feedback !== undefined) && <Copy kind="heading">{question.answer}</Copy>}
        </Notice>
      </Animated.View>
      {feedback === 1 ? <Button label="Continuer" onPress={() => { if (reached) setSummary(true); else advance(); }} />
        : feedback !== undefined ? null
        : question.choices ? question.choices.map((choice) =>
          <Button key={choice} label={choice} variant="secondary" onPress={() => grade(choice === question.answer ? 3 : 1, question)} />)
        : revealed !== undefined ? <>
          <Copy kind="muted">Temps de rappel · {time(revealed)}</Copy>
          <Row>{ratings.map((rating) => <Button key={rating} label={grades[rating - 1]}
            variant={rating === 3 ? 'primary' : 'secondary'} onPress={() => grade(rating, question)} />)}</Row>
        </> : question.mode === 'sequence' && !skip ? <Button label="Masquer et restituer" onPress={() => { started.current = Date.now(); setSkip(true); }} />
        : <Button label="Révéler la réponse" onPress={reveal} />}
    </> : <>
      <Copy>Aucune question disponible avec ce périmètre et ces exercices.</Copy>
      <Button label="Ma collection" onPress={() => router.push('/collection')} />
    </>}
    {reached && <Copy kind="muted">Objectif atteint. Tu peux continuer.</Copy>}
    <View><Button label="Voir le bilan" variant="secondary" disabled={feedback !== undefined && feedback > 1}
      onPress={() => setSummary(true)} /></View>
  </Screen>;
}
