import { router } from 'expo-router';
import { Button, Copy, EmptyState, ListItem, Notice, Screen, SectionHeader } from '../../components/ui';
import { Layers, Plus } from '../../components/icons';
import { sceneState } from '../../pao/scenes';
import { usePao } from '../../db/pao';

const statusLabels = { construction: 'En construction', ready: 'Prêtes', learning: 'En apprentissage', memorized: 'Mémorisées' } as const;

export default function SceneList() {
  const { data } = usePao();
  const items = (data.scenes ?? []).map((scene) => ({ scene, state: sceneState(data, scene) }));
  return <Screen tab>
    <Button label="Créer une information" icon={Plus} onPress={() => router.push({ pathname: '/mes-scenes/[id]', params: { id: 'nouvelle' } })} />
    {!items.length && <EmptyState icon={Layers} title="Tes informations à mémoriser apparaîtront ici." />}
    {(Object.keys(statusLabels) as (keyof typeof statusLabels)[]).map((status) => {
      const group = items.filter(({ state }) => state.status === status);
      return group.length > 0 && <Notice key={status}>
        <SectionHeader title={statusLabels[status]} />
        {group.map(({ scene, state }) => <ListItem key={scene.id} icon={Layers} title={scene.title}
          value={state.changed.length ? 'À actualiser' : state.missing.length ? state.missing.length + ' à compléter'
            : scene.card && Date.parse(scene.card.due) <= Date.now() ? 'À réviser' : undefined}
          onPress={() => router.push({ pathname: '/mes-scenes/[id]', params: { id: scene.id } })} />)}
      </Notice>;
    })}
    {items.length > 0 && <Copy kind="muted">Les informations et leurs révisions restent sur cet appareil.</Copy>}
  </Screen>;
}
