import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';
import { Icon, type IconName } from '@/components/icons';
import { C } from '@/lib/theme';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} size={24} color={typeof color === 'string' ? color : C.faint} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.faint,
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.border, ...(Platform.OS === 'web' ? { height: 64, paddingTop: 6, paddingBottom: 8 } : null) },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={tab('Heute', 'home')} />
      <Tabs.Screen name="history" options={tab('Verlauf', 'history')} />
      <Tabs.Screen name="progress" options={tab('Fortschritt', 'chart')} />
      <Tabs.Screen name="body" options={tab('Körper', 'body')} />
      <Tabs.Screen name="more" options={tab('Mehr', 'more')} />
    </Tabs>
  );
}
