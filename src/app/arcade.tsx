import { router } from 'expo-router';
import { useState } from 'react';
import { Activity, Hash, Play, Timer, Trophy } from '../components/icons';
import { Button, Chip, Copy, Disclosure, Notice, Row, Screen, SectionHeader } from '../components/ui';
import { usePao } from '../db/pao';
import { challengeNames, personalRecords, weakNumbers, type ChallengeKind } from '../pao/challenges';
import { exerciseLabels, exerciseTypes, type ExerciseType } from '../pao/training';
import { complete } from '../pao/types';

export default function Arcade() {
  const { data } = usePao();
  const [recall, setRecall] = useState<ExerciseType | 'mixed'>('mixed');
  const [length, setLength] = useState(1);
  const [scope, setScope] = useState('all');
  const records = personalRecords(data.challenges ?? []);
  const available = scope === 'weak' ? weakNumbers(data).length : Object.values(data.entries).filter(complete).length;
  function start(kind: ChallengeKind) {
    router.push({ pathname: '/epreuve', params: { kind, scope, type: recall, level: String(length) } });
  }
  return <Screen>
    <Copy kind="muted">{available} associations disponibles</Copy>
    <Row><Chip title="Toutes" active={scope === 'all'} onPress={() => setScope('all')} />
      <Chip title="Points faibles" active={scope === 'weak'} onPress={() => setScope('weak')} /></Row>
    <Notice>
      <SectionHeader title="Rappel actif" />
      <Disclosure title="Type de rappel" value={recall === 'mixed' ? 'Mélangé' : exerciseLabels[recall]}>
        <Row><Chip title="Mélangé" active={recall === 'mixed'} onPress={() => setRecall('mixed')} />
          {exerciseTypes.slice(0, 6).map((type) => <Chip key={type} title={exerciseLabels[type]} active={recall === type} onPress={() => setRecall(type)} />)}
        </Row>
      </Disclosure>
      <Button label="Speed Recall · 60 s" icon={Timer} disabled={!available} onPress={() => start('speed')} />
      <Button label="Perfect Run" icon={Trophy} variant="secondary" disabled={!available} onPress={() => start('perfect')} />
      <Copy kind="muted">Résultats autoévalués. Perfect Run se termine à la première erreur.</Copy>
    </Notice>
    <Notice>
      <SectionHeader title="Memory Rush" />
      <Row>{[1, 2, 3, 5, 8, 10].map((level) => <Chip key={level} title={level * 6 + ' chiffres'} active={length === level} onPress={() => setLength(level)} />)}</Row>
      <Button label="Mémoriser une suite" icon={Hash} disabled={!available} onPress={() => start('memory')} />
    </Notice>
    <Button label="Consolider les points faibles" icon={Activity} variant="secondary" disabled={!weakNumbers(data).length}
      onPress={() => router.push({ pathname: '/entrainement', params: { target: weakNumbers(data).join(',') } })} />
    <Disclosure title="Records personnels" value={String(records.length)}>
      {records.map((result) => {
        const [, recordScope, pool, type, level] = result.rules.split('|');
        const success = result.answers.filter((answer) => answer.success).length;
        const average = result.answers.reduce((sum, answer) => sum + answer.ms, 0) / result.answers.length;
        return <Notice key={result.id}>
          <Copy kind="heading">{challengeNames[result.kind]}</Copy>
          <Copy>{result.kind === 'memory'
            ? Number(level) * 6 + ' chiffres · ' + ((result.answers[0].memoryMs ?? 0) / 1000).toFixed(1) + ' s de mémorisation'
            : success + ' réussies sur ' + result.answers.length + ' · ' + (average / 1000).toFixed(1) + ' s/rappel'}</Copy>
          <Copy kind="muted">{recordScope === 'weak' ? 'Points faibles' : 'Toutes'} · {pool.split(',').length} associations · {
            result.kind === 'memory' ? 'Correction objective' : (type === 'mixed' ? 'Mélangé' : exerciseLabels[type as ExerciseType]) + ' · Autoévalué'}</Copy>
        </Notice>;
      })}
      {!records.length && <Copy kind="muted">Les épreuves terminées apparaîtront ici.</Copy>}
    </Disclosure>
  </Screen>;
}
