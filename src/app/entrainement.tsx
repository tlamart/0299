import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Round } from '../components/round';
import { Button, Chip, Copy, Row, Screen } from '../components/ui';
import { usePao } from '../db/pao';
import { exercise, modeLabels, type Challenge } from '../pao/exercises';
import { modes, type Mode } from '../pao/types';

export default function ExerciseRoute() {
  const { mode } = useLocalSearchParams<{ mode: Mode }>();
  if (!modes.includes(mode)) return <Screen><Copy>Choisis un exercice dans le catalogue.</Copy></Screen>;
  return <Practice key={mode} mode={mode} />;
}

function Practice({ mode }: { mode: Mode }) {
  const { data, change } = usePao();
  const [level, setLevel] = useState(1);
  const [round, setRound] = useState<Challenge | null>(() => exercise(data, mode, 1));
  const [index, setIndex] = useState(0);

  const next = (difficulty: number) => {
    setRound(exercise(data, mode, difficulty));
    setIndex((previous) => previous + 1);
  };

  return <Screen>
    <Copy kind="hero">{modeLabels[mode]}</Copy>
    {mode === 'sequence' && <Row>
      {[1, 2, 3].map((difficulty) => <Chip key={difficulty} title={`${difficulty * 6} chiffres`}
        active={level === difficulty} onPress={() => {
          setLevel(difficulty);
          next(difficulty);
        }} />)}
    </Row>}
    {round ? <Round key={index} challenge={round}
      record={(attempt) => change((current) => ({ ...current, attempts: [...current.attempts, attempt] }))}
      onNext={() => next(level)} /> : <>
      <Copy>{mode === 'encode' || mode === 'decode' || mode === 'sequence'
        ? 'Il faut au moins trois associations mémorisées. Le décodage et les suites utilisent des éléments sans ambiguïté.'
        : mode === 'recognition'
          ? 'Crée au moins deux associations avec des réponses distinctes.'
          : 'Crée une association complète. Le rappel inverse exige une réponse qui ne correspond qu’à un nombre.'}</Copy>
      <Button variant="secondary" label="Ouvrir ma collection" onPress={() => router.push('/collection')} />
    </>}
  </Screen>;
}
