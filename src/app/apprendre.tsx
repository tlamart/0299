import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Round } from '../components/round';
import { Button, Copy, Notice, Progress, Row, Screen } from '../components/ui';
import { usePao } from '../db/pao';
import { exercise, type Challenge } from '../pao/exercises';
import { introduce, planSession, reviewCard } from '../pao/schedule';
import { cueKey, labels, ratings, type Cue, type Rating } from '../pao/types';

const gradeLabels: Record<Rating, string> = { 1: 'À revoir', 2: 'Difficile', 3: 'Bien', 4: 'Facile' };

type ActiveSession = { queue: Cue[]; end: number; combo: Challenge | null };

export default function Learning() {
  const { data, change } = usePao();
  const [session, setSession] = useState<ActiveSession>();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const [success, setSuccess] = useState(0);
  const [combination, setCombination] = useState<boolean>();
  const [remaining, setRemaining] = useState(0);
  const start = useRef(0);
  const revealTime = useRef(0);
  const answered = useRef(new Set<string>());
  const plan = planSession(data, new Date());
  const cue = session?.queue[index];

  useEffect(() => {
    if (!session || done) return;
    const tick = () => {
      const now = Date.now();
      setRemaining(Math.max(0, Math.ceil((session.end - now) / 1000)));
      if (now >= session.end) setDone(true);
    };
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [session, done]);

  function startSession() {
    const now = new Date();
    const current = planSession(data, now);
    const combo = !current.resume && current.due.length <= current.queue.length &&
      (current.queue.length === 0 || current.queue.length * 22 + 60 <= data.preferences.minutes * 60)
      ? exercise(data, 'encode') : null;
    if (!current.queue.length && !combo) return;
    setSession({ queue: current.queue, end: now.getTime() + data.preferences.minutes * 60_000, combo });
    setRemaining(data.preferences.minutes * 60);
    setDone(false);
    setIndex(0);
    setSuccess(0);
    setCombination(undefined);
    setRevealed(false);
    answered.current.clear();
    start.current = now.getTime();
  }

  function introduceNext() {
    const next = planSession(data, new Date()).next;
    if (!next) return;
    if (data.entries[next]?.person && data.entries[next]?.action && data.entries[next]?.object) {
      change((current) => introduce(current, next, new Date()));
    } else {
      router.push({ pathname: '/association/[number]', params: { number: next, learn: '1' } });
    }
  }

  function grade(rating: Rating) {
    if (!session || !cue || answered.current.has(cueKey(cue)) || Date.now() >= session.end) return;
    try {
      change((current) => reviewCard(current, cue, rating, revealTime.current, new Date()));
      answered.current.add(cueKey(cue));
      if (rating >= 3) setSuccess((previous) => previous + 1);
      const next = index + 1;
      if (next >= session.queue.length && !session.combo) setDone(true);
      setIndex(next);
      setRevealed(false);
      start.current = Date.now();
      } catch { Alert.alert('Révision non enregistrée', 'Réessaie sur cet écran.'); }
  }

  if (done) return <Screen>
    <Copy kind="hero">Session terminée</Copy>
    <Copy>{index} {index === 1 ? 'rappel enregistré' : 'rappels enregistrés'} · {success} évalués « Bien » ou « Facile ».</Copy>
    {combination !== undefined && <Copy>{combination ? 'Scène trouvée.' : 'Scène à retravailler.'}</Copy>}
    <Copy kind="muted">Les prochains rappels seront répartis dans les jours à venir.</Copy>
    <Button label="Revenir à la session du jour" onPress={() => { setSession(undefined); setDone(false); }} />
    <Button label="Retour à l’accueil" variant="secondary" onPress={() => router.replace('/')} />
  </Screen>;

  if (!session) return <Screen>
    <Copy kind="hero">Quelques minutes de rappel</Copy>
    <Copy>{data.preferences.minutes} min · {plan.due.length} rappels disponibles</Copy>
    {plan.resume && <Notice><Copy kind="heading">Reprendre en douceur</Copy>
      <Copy>Les rappels passent en premier. Les nouveautés reviendront après quelques jours de pratique.</Copy></Notice>}
    {plan.queue.length > 0
      ? <Button label={`Commencer · jusqu’à ${plan.queue.length} rappels`} onPress={startSession} />
      : exercise(data, 'encode') ?
        <Button label="Pratiquer une combinaison" onPress={startSession} /> :
        <Copy kind="muted">Aucun rappel à faire maintenant. Tu peux découvrir une association ou t’entraîner librement.</Copy>}
    {plan.next && <Button variant="secondary" label={`Apprendre l’association ${plan.next} · ${plan.newCount} possible(s)`}
      onPress={introduceNext} />}
    <Button variant="secondary" label="Entraînement libre" onPress={() => router.push('/exercices')} />
  </Screen>;

  const entry = cue && data.entries[cue.number];
  return <Screen>
    <Copy kind="muted">{Math.floor(remaining / 60)} min {remaining % 60} s restantes</Copy>
    <Progress value={index} total={session.queue.length} label="Rappels enregistrés" />
    {cue && entry ? <Notice key={cueKey(cue)}>
      <Copy kind="heading">{cue.direction === 'forward' ? `Retrouve · ${labels[cue.field]}` : `Retrouve le nombre · ${labels[cue.field]}`}</Copy>
      <Copy kind="hero">{cue.direction === 'forward' ? cue.number : entry[cue.field]}</Copy>
      {revealed ? <>
        <Copy kind="heading">{cue.direction === 'forward' ? entry[cue.field] : cue.number}</Copy>
        <Copy>Comment s’est passé le rappel ?</Copy>
        <Row>{ratings.map((rating) => <Button key={rating} label={gradeLabels[rating]}
          variant={rating < 3 ? 'secondary' : 'primary'} onPress={() => grade(rating)} />)}</Row>
      </> : <Button label="Révéler" onPress={() => {
        revealTime.current = Math.min(86_400_000, Date.now() - start.current);
        setRevealed(true);
      }} />}
    </Notice> : session.combo && <Round challenge={session.combo}
      record={(attempt) => {
        change((current) => ({ ...current, attempts: [...current.attempts, attempt] }));
        setCombination(attempt.correct);
      }} onNext={() => setDone(true)} />}
    <Button label="Terminer maintenant" variant="secondary" onPress={() => setDone(true)} />
  </Screen>;
}
