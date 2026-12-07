import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Copy, Input, Notice, Row } from './ui';
import { normalizeCue } from '../pao/collection';
import { type Challenge } from '../pao/exercises';
import { fields, labels, type Attempt } from '../pao/types';

export function Round({ challenge, record, onNext }: {
  challenge: Challenge; record: (attempt: Attempt) => void; onNext: () => void;
}) {
  const memorizing = challenge.mode === 'sequence';
  const [recall, setRecall] = useState(!memorizing);
  const started = useRef(Date.now());
  const recorded = useRef(false);
  const [input, setInput] = useState('');
  const [parts, setParts] = useState(['', '', '']);
  const [result, setResult] = useState<Attempt>();
  const [revealed, setRevealed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timeAtReveal = useRef(0);
  const direct = challenge.mode === 'direct' || challenge.mode === 'chrono';
  const showClock = challenge.mode === 'chrono' && !revealed && !result;

  useEffect(() => {
    if (!showClock) return;
    const interval = setInterval(() => setElapsed(Math.floor((Date.now() - started.current) / 1000)), 250);
    return () => clearInterval(interval);
  }, [showClock]);

  function submit(correct: boolean) {
    if (recorded.current) return;
    const attempt: Attempt = {
      at: new Date().toISOString(), mode: challenge.mode, level: challenge.level, cues: challenge.cues,
      correct, ms: Math.min(86_400_000, direct ? timeAtReveal.current : Date.now() - started.current),
    };
    try {
      record(attempt);
      recorded.current = true;
      setResult(attempt);
    } catch { Alert.alert('Résultat non enregistré', 'Réessaie sur cet écran.'); }
  }

  return <>
    <Notice>
      <Copy kind="muted">{direct || challenge.mode === 'recognition' ? `Numéro → ${labels[challenge.cues[0].field]}`
        : challenge.mode === 'inverse' ? `${labels[challenge.cues[0].field]} → numéro`
          : memorizing && !recall ? 'Mémorise la suite par groupes de six' : 'Personne · Action · Objet'}</Copy>
      <Copy kind="hero">{memorizing && recall ? 'Restitue la suite' : challenge.prompt}</Copy>
      {showClock && <Copy kind="muted">{elapsed} s</Copy>}
      {memorizing && !recall && <Button label="Masquer et restituer" onPress={() => {
        started.current = Date.now();
        setRecall(true);
      }} />}
    </Notice>
    {result ? <>
      <Copy kind="heading">{result.correct ? 'Correct' : 'À revoir'} · {(result.ms / 1000).toFixed(1).replace('.', ',')} s</Copy>
      <Copy>{challenge.answer}</Copy>
      <Button label="Continuer" onPress={onNext} />
    </> : direct ? revealed ? <>
      <Copy kind="heading">{challenge.answer}</Copy>
      <Row>
        <Button label="Correct" onPress={() => submit(true)} />
        <Button label="À revoir" variant="secondary" onPress={() => submit(false)} />
      </Row>
    </> : <Button label="Révéler la réponse" onPress={() => {
      timeAtReveal.current = Date.now() - started.current;
      setRevealed(true);
    }} /> : challenge.choices ? challenge.choices.map((choice) =>
      <Button key={choice} label={choice} variant="secondary" onPress={() => submit(choice === challenge.answer)} />
    ) : challenge.mode === 'encode' ? <>
      {fields.map((field, index) => <Input key={field} label={labels[field]} value={parts[index]} maxLength={120}
        onChangeText={(text) => setParts((current) => current.map((part, position) => position === index ? text : part))} />)}
      <Button label="Vérifier" disabled={parts.some((part) => !part.trim())}
        onPress={() => submit(parts.every((part, index) => normalizeCue(part) === normalizeCue(challenge.scene![index])))} />
    </> : recall && <>
      <Input label={challenge.mode === 'inverse' ? 'Nombre à deux chiffres' : 'Suite numérique'}
        keyboardType="number-pad" value={input} maxLength={challenge.answer.length}
        onChangeText={(value) => setInput(value.replace(/\D/g, ''))} />
      <Button label="Vérifier" disabled={input.length !== challenge.answer.length}
        onPress={() => submit(input === challenge.answer)} />
    </>}
  </>;
}
