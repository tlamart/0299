import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Chip, Copy, Progress, Row, Screen, usePalette } from '../components/ui';
import { usePao } from '../db/pao';
import { mastery, masteryLabels } from '../pao/collection';
import { complete, numbers } from '../pao/types';

export default function Collection() {
  const { data } = usePao();
  const colors = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const [decade, setDecade] = useState(0);
  const completed = Object.values(data.entries).filter(complete).length;
  const columns = width < 380 || fontScale >= 1.3 ? 2 : 3;
  return <Screen>
    <Copy kind="hero">Les 100 associations</Copy>
    <Copy>{completed} créées. Chaque association peut être modifiée à tout moment.</Copy>
    <Progress value={completed} total={100} label="Associations créées" />
    <Row>{Array.from({ length: 10 }, (_, index) =>
      <Chip key={index} title={`${index}0–${index}9`} active={decade === index} onPress={() => setDecade(index)} />)}</Row>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {numbers.slice(decade * 10, decade * 10 + 10).map((number) => {
        const state = mastery(data, number);
        const entry = data.entries[number];
        return <Pressable key={number} accessibilityRole="button"
          accessibilityLabel={`${number}, ${entry?.person || 'sans personne'}, ${masteryLabels[state]}`}
          onPress={() => router.push({ pathname: '/association/[number]', params: { number } })}
          style={({ pressed }) => ({
            width: (width - 40 - 8 * (columns - 1)) / columns, minHeight: 111, padding: 11, gap: 4,
            borderWidth: 1, borderColor: colors.border, borderRadius: 12,
            backgroundColor: state === 'empty' ? 'transparent' : colors.surface, opacity: pressed ? 0.7 : 1,
          })}>
          <Text style={{ color: colors.primary, fontSize: 25, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{number}</Text>
          <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '600' }}>{entry?.person || 'Libre'}</Text>
          <Copy kind="muted">{masteryLabels[state]}</Copy>
        </Pressable>;
      })}
    </View>
  </Screen>;
}
