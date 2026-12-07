import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Copy, Notice, Progress, Rule, Screen } from '../components/ui';
import { usePao } from '../db/pao';
import { modeLabels } from '../pao/exercises';
import { summaries } from '../pao/statistics';

const percent = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)} %`;
const seconds = (value: number | null) => value === null ? '—' : `${(value / 1000).toFixed(1).replace('.', ',')} s`;

export default function Progression() {
  const { data } = usePao();
  const result = summaries(data, new Date());
  const levels = [
    ['Créées', result.created], ['Mémorisées', result.memorized],
    ['Automatisées', result.automatic], ['Opérationnelles', result.operational],
  ] as const;
  const goals = [
    ['Objectif du jour', data.preferences.dailyGoal, result.daily],
    ['Objectif de la semaine', data.preferences.weeklyGoal, result.weekly],
  ] as const;
  return <Screen>
    <Copy kind="hero">Maîtrise et progrès</Copy>
    {levels.map(([label, count]) => <View key={label} style={{ gap: 7 }}>
      <Copy kind="heading">{label} · {count} / 100</Copy>
      <Progress value={count} total={100} label={label} />
    </View>)}
    <Copy kind="muted">Créée : trois éléments renseignés. Mémorisée : deux rappels directs évalués Bien ou Facile par élément. Automatisée : ces rappels prennent au plus {data.preferences.fastSeconds} s. Opérationnelle : chaque élément a aussi servi dans une combinaison réussie.</Copy>
    {result.created < 100 && <Copy kind="muted">Prochain palier · {Math.floor(result.created / 10 + 1) * 10} associations créées.</Copy>}
    {goals.filter(([, target]) => target > 0).map(([label, target, count]) => <Notice key={label}>
      <Copy kind="heading">{label}</Copy>
      <Copy>{count} / {target} rappels</Copy>
      <Progress value={count} total={target} label={label} />
    </Notice>)}
    <Rule />
    <Copy kind="heading">Sept jours de rappels directs</Copy>
    <Copy kind="muted">Réussite selon les évaluations Bien ou Facile. Temps moyen des rappels réussis.</Copy>
    {result.lastDays.map(({ day, count, accuracy, ms }) => <Copy key={day}>
      {day.slice(8)}/{day.slice(5, 7)} · {count} · {percent(accuracy)} · {seconds(ms)}
    </Copy>)}
    <Rule />
    <Copy kind="heading">Associations à retravailler</Copy>
    {!result.difficult.length && <Copy kind="muted">Les difficultés apparaîtront après les premières révisions.</Copy>}
    {result.difficult.map(({ number, count, difficult }) =>
      <Button key={number} variant="secondary" label={`${number} · ${difficult} sur ${count} difficiles ou à revoir`}
        onPress={() => router.push({ pathname: '/association/[number]', params: { number } })} />)}
    <Rule />
    <Copy kind="heading">Exercices et records</Copy>
    {!result.exercises.length && <Copy kind="muted">Un premier exercice suffit pour afficher tes résultats.</Copy>}
    {result.exercises.map(({ mode, level, total, accuracy, ms, record }) =>
      <View key={`${mode}:${level}`} style={{ gap: 4 }}>
        <Copy>{modeLabels[mode]}{mode === 'sequence' ? ` · ${level * 6} chiffres` : mode === 'recognition' ? ` · ${level} choix` : ''}</Copy>
        <Copy kind="muted">{total} essais · {percent(accuracy)} de réussite · moyenne {seconds(ms)} · record {seconds(record)}</Copy>
      </View>)}
  </Screen>;
}
