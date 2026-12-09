import { Pressable } from 'react-native';
import { MasteryMark } from '../components/mastery';
import { router } from 'expo-router';
import { Activity, Check, LayoutGrid, Play, Target, Trophy } from '../components/icons';
import { Button, Chip, Copy, Disclosure, ListItem, Notice, Progress, Row, Screen, SectionHeader, StatTile, usePalette } from '../components/ui';
import { usePao } from '../db/pao';
import { achievementLabels, chapterNumbers, chapterProgress, finalProgress } from '../pao/challenges';
import { mastery, masteryLabels } from '../pao/collection';
import { numbers } from '../pao/types';

export default function Mastery() {
  const { data } = usePao();
  const colors = usePalette();
  const final = finalProgress(data);
  const achievements = achievementLabels(data);
  const chapters = [...'0123456789'].map((digit) => ({ digit, ...chapterProgress(data, digit) }));
  const counts = chapters.reduce((total, chapter) => ({ created: total.created + chapter.created, remembered: total.remembered + chapter.remembered,
    automatic: total.automatic + chapter.automatic }), { created: 0, remembered: 0, automatic: 0 });
  return <Screen>
    <SectionHeader title={final.victory ? 'PAO maîtrisé' : 'Objectif 99'} />
    <Notice><Row>
      <StatTile label="Créées" value={counts.created + '/100'} icon={LayoutGrid} />
      <StatTile label="Mémorisées" value={counts.remembered + '/100'} icon={Check} />
      <StatTile label="Automatisées" value={counts.automatic + '/100'} icon={Activity} />
    </Row><Progress label="Automatisées" value={counts.automatic} total={100} /></Notice>
    {final.victory && <Button label="Entretenir mon PAO" icon={Play} onPress={() => router.push('/quotidien')} />}
    {chapters.map(({ digit, created, remembered, automatic, grade, covered }) => <Disclosure key={digit}
      title={digit + '0–' + digit + '9'} value={grade ?? created + '/10 créées'} icon={grade ? Trophy : Target}>
      <Copy>{remembered} mémorisées · {automatic} automatisées · {covered}/60 indices évalués</Copy>
      <Row>{chapterNumbers(digit).map((number) => {
        const state = mastery(data, number);
        return <Chip key={number} title={number + ' · ' + masteryLabels[state]} active={false} onPress={() =>
          router.push({ pathname: '/fiche/[number]', params: { number } })} />;
      })}</Row>
      <Button label="Défi de chapitre" icon={Trophy} disabled={!created}
        onPress={() => router.push({ pathname: '/epreuve', params: { kind: 'chapter', scope: digit } })} />
      <Button label="Entraînement ciblé" variant="plain" icon={Play} disabled={!created}
        onPress={() => router.push({ pathname: '/entrainement', params: { target: chapterNumbers(digit).join(',') } })} />
    </Disclosure>)}
    <Disclosure title="Vue 00–99" icon={LayoutGrid}>
      <Row>{numbers.map((number) => {
        const state = mastery(data, number);
        return <Pressable key={number} accessibilityRole="button" accessibilityLabel={number + ', ' + masteryLabels[state]}
          onPress={() => router.push({ pathname: '/fiche/[number]', params: { number } })}
          style={{ minWidth: 48, minHeight: 48, paddingVertical: 5, gap: 2, alignItems: 'center',
            justifyContent: 'center', borderWidth: 1, borderColor: colors.outline, borderRadius: 8 }}>
          <Copy>{number}</Copy><MasteryMark state={state} size={14} />
        </Pressable>;
      })}</Row>
      <Copy kind="muted">La fiche indique l’état de chaque élément.</Copy>
    </Disclosure>
    <Notice>
      <SectionHeader title="Examen final" />
      <ListItem title="Nombres validés en épreuve" value={final.passed + '/100'} />
      <ListItem title="Maîtrise opérationnelle" value={final.operational + '/100'} />
      <Button label={final.victory ? 'Reprendre une épreuve' : 'Poursuivre l’examen'} icon={Trophy} disabled={counts.created < 100}
        onPress={() => router.push({ pathname: '/epreuve', params: { kind: 'final', scope: 'all' } })} />
      <Copy kind="muted">Disponible dès 100 associations complètes. Les réponses se cumulent. Différencie les indices ambigus pour couvrir les deux sens.</Copy>
    </Notice>
    <Disclosure title="Succès" value={String(achievements.length)}>
      {achievements.map((label) => <ListItem key={label} title={label} icon={label.includes('jours de pratique') ? Activity : Trophy} />)}
    </Disclosure>
  </Screen>;
}
