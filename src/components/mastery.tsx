import { Activity, Circle, CircleCheck, Minus, Trophy, Zap } from './icons';
import { Glyph, type Tone } from './ui';
import { type Mastery } from '../pao/collection';

const marks = {
  empty: { icon: Minus, tone: 'muted' },
  created: { icon: Circle, tone: 'muted' },
  learning: { icon: Activity, tone: 'warning' },
  memorized: { icon: CircleCheck, tone: 'success' },
  automatic: { icon: Zap, tone: 'success' },
  operational: { icon: Trophy, tone: 'primary' },
} satisfies Record<Mastery, { icon: typeof Circle; tone: Tone }>;

export function MasteryMark({ state, size = 17 }: { state: Mastery; size?: number }) {
  const { icon, tone } = marks[state];
  return <Glyph icon={icon} tone={tone} size={size} />;
}
