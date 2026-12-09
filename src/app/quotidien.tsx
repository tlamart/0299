import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { Activity, CalendarClock, Check, Flag, LayoutGrid, Play, Plus, Target, Timer } from '../components/icons';
import { Button, Chip, Copy, Disclosure, ListItem, Notice, Progress, Row, Screen, StatTile } from '../components/ui';
import { usePao } from '../db/pao';
import { advanceDaily, dailyPhase, dailyPhases, planDaily, summarizeDaily, type DailyTraining } from '../pao/daily';
import { missingSceneNumbers, sceneState } from '../pao/scenes';
import { localDay } from '../pao/types';

const titles = { review: 'Réviser', create: 'Créer', learn: 'Apprendre', summary: 'Bilan du jour' };

export default function Daily() {
  const { data, change } = usePao();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []));
  const day = localDay(now);
  const phase = dailyPhase(data, day);
  const plan = planDaily(data, day, now);
  const index = dailyPhases.indexOf(phase);
  const transition = () => {
    const currentTime = new Date();
    try { change((current) => advanceDaily(current, phase, day, currentTime)); }
    catch { Alert.alert('Étape non enregistrée', 'Réessaie dans un instant.'); }
    setNow(currentTime);
  };
  const practice = (step: DailyTraining) => router.push({
    pathname: '/entrainement', params: { daily: step, day },
  });
  const priority = missingSceneNumbers(data)[0];
  const dueScenes = (data.scenes ?? []).filter((scene) => scene.card && Date.parse(scene.card.due) <= +now && sceneState(data, scene).status !== 'construction');
  const create = (number = priority?.[0] ?? plan.missing, prioritized = !!priority) => {
    if (number) router.push({ pathname: '/association/[number]', params: { number, daily: 'create', priority: prioritized ? '1' : '0' } });
  };
  const goalReached = plan.goal > 0 && plan.created >= plan.goal;
  const shouldCreate = plan.goal > 0 && !goalReached && !!plan.missing;
  const goalChoices = <Disclosure title="Objectif de création" icon={Target} value={plan.goal ? String(plan.goal) : 'Désactivé'}>
    <Row>{Array.from({ length: 11 }, (_, count) => <Chip key={count} title={count === 0 ? 'Désactivé' : String(count)}
      active={plan.goal === count} onPress={() => {
        try {
          change((current) => ({ ...current, preferences: { ...current.preferences, newPerDay: count } }));
        } catch { Alert.alert('Objectif non enregistré', 'Réessaie dans un instant.'); }
      }} />)}</Row>
  </Disclosure>;

  return <Screen>
    <Row>
      <Copy kind="muted">{now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</Copy>
      <Copy kind="muted">· Étape {index + 1} / 4</Copy>
    </Row>
    <Progress value={index + 1} total={4} label="Étape du parcours quotidien" />
    <Copy kind="hero">{titles[phase]}</Copy>
    {phase === 'review' && <>
      <Notice><Row><StatTile icon={CalendarClock} label="Rappels dus" value={plan.dueCount} /></Row></Notice>
      {dueScenes.length > 0 && <Disclosure title="Informations à réviser" value={String(dueScenes.length)}>
        {dueScenes.map((scene) => <ListItem key={scene.id} icon={CalendarClock} title={scene.title}
          onPress={() => router.push({ pathname: '/mes-scenes/[id]', params: { id: scene.id } })} />)}
      </Disclosure>}
      {plan.dueCount > 0 && <Button label="Réviser" icon={Play} onPress={() => practice('review')} />}
      <Button label={plan.dueCount ? 'Passer à la création' : 'Continuer vers la création'}
        variant={plan.dueCount ? 'plain' : 'primary'} onPress={transition} />
    </>}
    {phase === 'create' && <>
      <Notice>
        <Row><StatTile icon={Plus} label="Créées aujourd’hui" value={plan.goal ? `${plan.created} / ${plan.goal}` : plan.created} /></Row>
        {plan.goal > 0 && <Progress value={plan.created} total={plan.goal} label="Objectif de création" />}
        {!plan.missing && <Copy kind="muted">La collection est complète.</Copy>}
        {goalReached && <ListItem title="Objectif atteint" icon={Check} />}
      </Notice>
      {shouldCreate && <Button label={'Créer ' + (priority?.[0] ?? plan.missing)} icon={Plus} onPress={() => create()} />}
      <Button label={shouldCreate ? 'Passer à l’apprentissage' : 'Continuer vers l’apprentissage'}
        variant={shouldCreate ? 'plain' : 'primary'} onPress={transition} />
      {plan.missing && !shouldCreate && <Button label={`Créer ${plan.missing} quand même`} icon={Plus} variant="secondary" onPress={() => create()} />}
      {priority && <ListItem title={priority[0] + ' requis dans ' + priority[1] + ' information(s)'} icon={Target} />}
      {priority && plan.missing && priority[0] !== plan.missing && <Button label="Suivre l’ordre numérique" variant="plain"
        onPress={() => create(plan.missing, false)} />}
      {goalChoices}
    </>}
    {phase === 'learn' && <>
      <Notice><Row><StatTile icon={LayoutGrid} label="Nouvelles à travailler" value={plan.study.length} /></Row></Notice>
      {plan.study.length > 0 && <Button label="Apprendre les nouvelles" icon={Play} onPress={() => practice('learn')} />}
      <Button label="Voir le bilan" icon={Flag} variant={plan.study.length ? 'plain' : 'primary'} onPress={transition} />
    </>}
    {phase === 'summary' && <>
      <DailySummary day={day} created={plan.created} />
      <Button label="Retour à l’accueil" variant="secondary" onPress={() => router.dismissTo('/')} />
    </>}
    {phase !== 'review' && <Disclosure title="Reprendre une étape">
      {plan.dueCount > 0 && phase !== 'create' && <ListItem title="Réviser les rappels dus" icon={CalendarClock} onPress={() => practice('review')} />}
      {plan.missing && phase !== 'create' && <ListItem title={`Créer ${plan.missing}`} icon={Plus} onPress={() => create()} />}
      {plan.study.length > 0 && phase === 'summary' && <ListItem title="Apprendre les nouvelles" icon={Play} onPress={() => practice('learn')} />}
      <ListItem title="Entraînement libre" icon={Activity} onPress={() => router.push('/entrainement')} />
    </Disclosure>}
  </Screen>;
}

function DailySummary({ day, created }: { day: string; created: number }) {
  const { data } = usePao();
  const { recalls, success, worked, recallMs, memorized } = summarizeDaily(data, day);
  const seconds = Math.round(recallMs / 1000);
  const duration = seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`;
  return <>
    <Notice style={{ gap: 16 }}>
      <Row>
        <StatTile icon={Plus} label="Créées" value={created} />
        <StatTile icon={LayoutGrid} label="Travaillées" value={worked} tone="object" />
      </Row>
      <Row>
        <StatTile icon={Activity} label="Rappels actifs" value={recalls} />
        <StatTile icon={Check} label="Rappels réussis" value={recalls ? `${Math.round(success / recalls * 100)} %` : '—'} tone="success" />
      </Row>
      <Row><StatTile icon={Timer} label="Temps de pratique mesuré" value={duration} tone="number" /></Row>
    </Notice>
    <Notice>
      <ListItem icon={Target} title="Associations mémorisées" value={`${memorized} / 100`} />
      <Progress value={memorized} total={100} label="Associations mémorisées" />
    </Notice>
  </>;
}
