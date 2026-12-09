import { router } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';
import { Activity, Check, Hash, Info, Play, Target, Timer, Trophy, Zap } from '../../components/icons';
import { Chip, Copy, Disclosure, EmptyState, ListItem, Notice, Progress, Row, Screen, SectionHeader, StatTile, usePalette } from '../../components/ui';
import { usePao } from '../../db/pao';
import { modeLabels } from '../../pao/exercises';
import { summaries } from '../../pao/statistics';

const percent = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)} %`;
const seconds = (value: number | null) => value === null ? '—' : `${(value / 1000).toFixed(1).replace('.', ',')} s`;

export default function Progression() {
  const { data } = usePao();
  const colors = usePalette();
  const { fontScale } = useWindowDimensions();
  const result = summaries(data, new Date());
  const total = result.lastDays.reduce((sum, day) => sum + day.count, 0);
  const successful = result.lastDays.reduce((sum, day) => sum + Math.round(day.count * (day.accuracy ?? 0)), 0);
  const successfulMs = result.lastDays.reduce((sum, day) => sum + (day.ms ?? 0) * Math.round(day.count * (day.accuracy ?? 0)), 0);
  const max = Math.max(1, ...result.lastDays.map((day) => day.count));
  const goals = [
    ['Objectif du jour', data.preferences.dailyGoal, result.daily],
    ['Objectif de la semaine', data.preferences.weeklyGoal, result.weekly],
  ] as const;

  return <Screen tab>
    <Row>
      <Chip title="Objectif 99" active={false} icon={Target} onPress={() => router.push('/maitrise')} />
      <Chip title="Arcade" active={false} icon={Play} onPress={() => router.push('/arcade')} />
      <Chip title="Régularité" active={false} icon={Activity} onPress={() => router.push('/habitudes')} />
    </Row>
    <Notice>
      <SectionHeader title="Collection" />
      <Progress value={result.created} total={100} label="Associations créées sur 100" />
      <Row style={{ alignItems: 'flex-start' }}>
        <StatTile label="Créées" value={`${result.created}/100`} icon={Hash} />
        <StatTile label="Mémorisées" value={result.memorized} icon={Check} tone="success" />
        <StatTile label="Automatisées" value={result.automatic} icon={Zap} tone="action" />
      </Row>
    </Notice>
    <SectionHeader title="Rappels directs · 7 jours" />
    {total ? <Notice>
      <Row style={{ alignItems: 'flex-start' }}>
        <StatTile label="Réussite" value={percent(successful / total)} icon={Check} tone="success" />
        <StatTile label="Temps moyen réussi" value={seconds(successful ? successfulMs / successful : null)} icon={Timer} tone="number" />
      </Row>
      {fontScale < 1.65 ? <View style={{ flexDirection: 'row', gap: 5, justifyContent: 'space-between', paddingTop: 8 }}>
        {result.lastDays.map(({ day, count }) => {
          const label = `${day.slice(8)}/${day.slice(5, 7)}`;
          return <View key={day} accessible accessibilityLabel={`${label}, ${count} rappels`}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
            <Copy kind="muted" style={{ fontSize: 12 }}>{count}</Copy>
            <View style={{ width: '70%', height: Math.max(2, 70 * count / max), backgroundColor: count ? colors.primary : colors.outline,
              borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
            <Copy kind="muted" style={{ fontSize: 11 }}>{label}</Copy>
          </View>;
        })}
      </View> : result.lastDays.map(({ day, count }) => <ListItem key={day} title={`${day.slice(8)}/${day.slice(5, 7)}`} value={String(count)} />)}
    </Notice> : <EmptyState icon={Activity} title="Aucun rappel direct ces sept derniers jours" />}
    {goals.filter(([, target]) => target > 0).map(([label, target, count]) => <Notice key={label}>
      <ListItem title={label} value={`${count}/${target}`} icon={Target} />
      <Progress value={count} total={target} label={label} />
    </Notice>)}
    <SectionHeader title="À retravailler" />
    {result.difficult.length ? <Row>{result.difficult.map(({ number, count, difficult }) =>
      <Chip key={number} title={`${number} · ${difficult}/${count}`} icon={Play} tone="warning" active={false}
        onPress={() => router.push({ pathname: '/entrainement', params: { target: number } })} />)}</Row> :
      <Copy kind="muted">Aucune difficulté relevée.</Copy>}
    <SectionHeader title="Records" />
    {result.exercises.length ? result.exercises.map(({ mode, level, total: attempts, accuracy, ms, record }) => {
      const label = modeLabels[mode] + (mode === 'sequence' ? ` · ${level * 6} chiffres` : mode === 'recognition' ? ` · ${level} choix` : '');
      return <Disclosure key={`${mode}:${level}`} title={label} icon={Trophy} value={seconds(record)}>
        <Copy kind="muted">{attempts} essais · {percent(accuracy)} réussis · moyenne {seconds(ms)}</Copy>
      </Disclosure>;
    }) : <Copy kind="muted">Aucun record enregistré.</Copy>}
    <Disclosure title="Comment lire mes progrès ?" icon={Info}>
      <Copy kind="muted">{result.operational} opérationnelles · une combinaison réussie pour chaque élément.</Copy>
      <Copy kind="muted">Mémorisée · deux rappels directs réussis par élément à au moins 20 h d’intervalle.</Copy>
      <Copy kind="muted">Automatisée · Bien ou Facile en {data.preferences.fastSeconds} s maximum.</Copy>
      <Copy kind="muted">Difficile compte comme un rappel réussi. Les temps sont séparés par exercice et par niveau.</Copy>
    </Disclosure>
  </Screen>;
}
