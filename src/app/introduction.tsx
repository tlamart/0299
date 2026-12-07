import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Copy, Notice, Row, Rule, Screen } from '../components/ui';
import { sounds } from '../pao/suggestions';

const parts = [
  { number: '00', label: 'Personne', value: 'Zeus' },
  { number: '07', label: 'Action', value: 'lance une flamme' },
  { number: '18', label: 'Objet', value: 'un rocher' },
];

export default function Introduction() {
  const [shown, setShown] = useState(0);
  return <Screen>
    <Copy kind="hero">Six chiffres, une scène</Copy>
    <Copy>Pour chaque nombre de 00 à 99, choisis une personne, une action et un objet. Pour mémoriser six chiffres, prends l’élément voulu dans chacune des trois paires.</Copy>
    <Notice>
      <Copy kind="heading">Essaie avec 00 · 07 · 18</Copy>
      {parts.map(({ number, label, value }, index) => <Row key={number}>
        <Copy>{number} · {label}</Copy>
        {shown > index && <Copy kind="heading">{value}</Copy>}
      </Row>)}
      {shown < parts.length ? <Button label={`Révéler · ${parts[shown].label}`} onPress={() => setShown(shown + 1)} /> :
        <>
          <Copy>Imagine Zeus lancer une flamme qui engloutit un rocher. Ajoute une explosion de couleur et du mouvement pour que la scène te reste en tête.</Copy>
          <Button variant="secondary" label="Rejouer l’exemple" onPress={() => setShown(0)} />
        </>}
    </Notice>
    <Copy>Pour décoder ta scène, retrouve le nombre de la personne, puis celui de l’action, puis celui de l’objet. Garde toujours les zéros initiaux.</Copy>
    <Rule />
    <Copy kind="heading">Le système majeur</Copy>
    <Copy>Lis les sons prononcés dans l’ordre. Zeus se prononce /zøs/, ce qui donne deux sons du groupe 0 et donc 00. Les voyelles et le h muet ne représentent aucun chiffre. Tes associations personnelles peuvent suivre une autre idée.</Copy>
    <Row>{sounds.map((sound, digit) => <Copy key={digit} kind="muted" style={{ minWidth: '42%' }}>{digit} · {sound}</Copy>)}</Row>
    <Button label="Créer l’association 00" onPress={() => router.push({ pathname: '/association/[number]', params: { number: '00' } })} />
  </Screen>;
}
