import { Activity, Palette, Zap } from './icons';
import { Chip, Copy, Glyph, Row, SwitchRow } from './ui';
import type { TrainingOptions } from '../pao/training';

export const orderLabels = { adaptive: 'Adaptatif', random: 'Aléatoire', numeric: 'Numérique', type: 'Par exercice' } as const;
export const noveltyLabels = { all: 'Toutes', adaptive: 'Adaptative', reviews: 'Révisions seules' } as const;
export const scopeLabels = { all: '00–99', decades: 'Dizaines', selection: 'Sélection', difficult: 'Difficiles', new: 'Nouvelles' } as const;
export const durationLabel = (duration: TrainingOptions['duration']) => duration ? `${duration} min` : 'Sans limite';

type InterfaceOptions = Pick<TrainingOptions, 'theme' | 'motion' | 'vibration'>;

export function InterfacePreferences({ options, onChange }: {
  options: InterfaceOptions; onChange: (patch: Partial<InterfaceOptions>) => void;
}) {
  return <>
    <Row><Glyph icon={Palette} size={18} /><Copy kind="muted">Thème</Copy></Row>
    <Row>{([['system', 'Système'], ['light', 'Clair'], ['dark', 'Sombre']] as const).map(([theme, title]) =>
      <Chip key={theme} title={title} active={options.theme === theme} onPress={() => onChange({ theme })} />)}</Row>
    <SwitchRow icon={Activity} title="Animations" value={options.motion} onChange={(motion) => onChange({ motion })} />
    <SwitchRow icon={Zap} title="Vibrations" value={options.vibration} onChange={(vibration) => onChange({ vibration })} />
  </>;
}
