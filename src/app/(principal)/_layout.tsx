import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartNoAxesCombined, House, Layers, LayoutGrid } from '../../components/icons';
import { usePalette } from '../../components/ui';
import { touchSize } from '../../components/theme';

export default function MainTabs() {
  const colors = usePalette();
  const { bottom } = useSafeAreaInsets();
  return <Tabs backBehavior="history" screenOptions={{
    headerShadowVisible: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.muted,
    tabBarActiveBackgroundColor: colors.selected,
    tabBarStyle: { height: 60 + bottom, backgroundColor: colors.surface, borderTopColor: colors.border },
    tabBarItemStyle: { minHeight: touchSize },
    tabBarLabelStyle: { fontSize: 13, fontWeight: '700', marginBottom: 3 },
  }}>
    <Tabs.Screen name="index" options={{ title: 'Accueil', headerShown: false,
      tabBarIcon: ({ color, size }) => <House color={color} size={size} accessible={false} /> }} />
    <Tabs.Screen name="collection" options={{ title: 'Ma collection', tabBarLabel: 'PAO',
      tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} accessible={false} /> }} />
    <Tabs.Screen name="scenes" options={{ title: 'Scènes',
      tabBarIcon: ({ color, size }) => <Layers color={color} size={size} accessible={false} /> }} />
    <Tabs.Screen name="progression" options={{ title: 'Mes progrès', tabBarLabel: 'Progrès',
      tabBarIcon: ({ color, size }) => <ChartNoAxesCombined color={color} size={size} accessible={false} /> }} />
  </Tabs>;
}
