import { router } from 'expo-router';
import { useState } from 'react';
import { ArrowRight, Eye, Hash, Plus, RotateCcw, fieldIcons } from '../components/icons';
import { Button, Copy, Disclosure, Glyph, ListItem, Notice, Row, Screen } from '../components/ui';
import { labels } from '../pao/types';
import { sounds } from '../pao/suggestions';

const parts = [
  { number: '00', field: 'person', value: 'Zeus' },
  { number: '07', field: 'action', value: 'lance une flamme' },
  { number: '18', field: 'object', value: 'un rocher' },
] as const;

export default function Introduction() {
  const [shown, setShown] = useState(0);
  return <Screen>
    <Copy kind="hero">Six chiffres, une scène</Copy>
    <Copy>Associe à chaque nombre une personne, une action et un objet. Pour une scène, prends un élément par paire.</Copy>
    <Notice>
      <Row><Glyph icon={Hash} /><Copy kind="heading">00 07 18</Copy><Glyph icon={ArrowRight} /></Row>
      {parts.map(({ number, field, value }, index) => <ListItem key={number} icon={fieldIcons[field]} tone={field}
        title={`${number} · ${labels[field]}`} value={shown > index ? value : undefined} />)}
      {shown < parts.length ? <Button label={`Révéler · ${labels[parts[shown].field]}`} icon={Eye} onPress={() => setShown(shown + 1)} /> :
        <>
          <Copy>Imagine Zeus lancer une flamme qui engloutit un rocher.</Copy>
          <Button variant="plain" label="Rejouer" icon={RotateCcw} onPress={() => setShown(0)} />
        </>}
    </Notice>
    <Disclosure title="Décoder une scène">
      <Copy>Retrouve le nombre de la personne, puis de l’action, puis de l’objet. Garde les zéros initiaux.</Copy>
    </Disclosure>
    <Disclosure title="Le système majeur">
      <Copy>Zeus se prononce /zøs/. Les deux sons du groupe 0 donnent 00. Les voyelles et le h muet ne comptent pas.</Copy>
      <Row>{sounds.map((sound, digit) => <Copy key={digit} kind="muted" style={{ minWidth: '42%' }}>{digit} · {sound}</Copy>)}</Row>
      <Copy kind="muted">Tu peux aussi choisir tes propres associations.</Copy>
    </Disclosure>
    <Button label="Créer l’association 00" icon={Plus} onPress={() => router.push({ pathname: '/association/[number]', params: { number: '00' } })} />
  </Screen>;
}
