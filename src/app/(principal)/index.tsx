import { router } from 'expo-router';
import { Text, View, useWindowDimensions } from 'react-native';
import { Activity, CalendarClock, Check, LayoutGrid, Play, Settings, SlidersHorizontal, Zap } from '../../components/icons';
import { Button, Copy, IconButton, ListItem, Notice, ProgressRing, Row, Screen, StatTile, usePalette } from '../../components/ui';
import { durationLabel, orderLabels, scopeLabels } from '../../components/training-preferences';
import { usePao } from '../../db/pao';
import { dailyPhase } from '../../pao/daily';
import { localDay } from '../../pao/types';
import { summaries } from '../../pao/statistics';
import { exerciseTypes, trainingOptions } from '../../pao/training';

export default function Home() {
  const { data } = usePao();
  const palette = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360;
  const { created, memorized, automatic } = summaries(data, new Date());
  const options = trainingOptions(data.preferences.training);
  const scope = options.scope === 'selection' ? `${options.selection.length} nombres`
    : options.scope === 'decades' ? `${options.decades.length} dizaines` : scopeLabels[options.scope];
  const phase = dailyPhase(data, localDay(new Date()));
  const dailyLabel = { review: 'Parcours du jour', create: 'Reprendre le parcours', learn: 'Reprendre le parcours', summary: 'Bilan du jour' }[phase];
  return <Screen top tab>
    <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
      <View style={{ flexShrink: 1 }}>
        <Copy kind="hero" style={{ fontStyle: 'italic', fontSize: 44, lineHeight: 55 }}>
          Z<Text style={{ color: palette.primary }}>99</Text>
        </Copy>
        <Copy kind="muted">Entraîne ta mémoire.</Copy>
      </View>
      <IconButton icon={Settings} label="Paramètres" onPress={() => router.push('/parametres')} />
    </Row>
    <Button label={dailyLabel} icon={CalendarClock} onPress={() => router.push('/quotidien')} />
    <Row>
      <Button label="5 rappels express" icon={Play} variant="secondary" onPress={() => router.push({ pathname: '/entrainement', params: { express: '1' } })} />
      <Button label="Régularité" icon={Activity} variant="plain" onPress={() => router.push('/habitudes')} />
    </Row>
    <Notice>
      <Row style={{ justifyContent: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: fontScale > 1.5 ? 146 : 110 }}>
          <Copy kind="heading">Mon système PAO</Copy>
          <Row><LayoutGrid size={16} color={palette.muted} accessible={false} /><Copy kind="muted">Associations créées</Copy></Row>
        </View>
        <ProgressRing value={created} size={compact ? 92 : 120} />
      </Row>
      <Row>
        <StatTile icon={Check} label="Mémorisées" value={memorized} tone="success" />
        <StatTile icon={Zap} label="Automatisées" value={automatic} />
      </Row>
    </Notice>
    <Button label="S’entraîner" icon={Play} variant="secondary" onPress={() => router.push('/entrainement')} />
    <ListItem title="Réglages d’entraînement" icon={SlidersHorizontal}
      value={`${durationLabel(options.duration)} · ${orderLabels[options.order]} · ${options.types.length}/${exerciseTypes.length} · ${scope}`}
      onPress={() => router.push('/reglages-entrainement')} />
  </Screen>;
}
