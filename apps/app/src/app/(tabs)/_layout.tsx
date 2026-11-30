import { Tabs } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Icon, type IconName } from '@/components/icons';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C } from '@/lib/theme';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} size={24} color={typeof color === 'string' ? color : C.faint} />,
});

export default function TabsLayout() {
  const { d } = useGym();
  const router = useRouter();
  const needsOnboarding = !!d.settings && !d.prefs.onboardingDone;

  // first start of an account: short introduction, skippable
  useEffect(() => {
    if (needsOnboarding) router.push('/onboarding');
  }, [needsOnboarding, router]);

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
      <Tabs.Screen name="index" options={tab(t('tabs.today'), 'home')} />
      <Tabs.Screen name="history" options={tab(t('tabs.history'), 'history')} />
      <Tabs.Screen name="analysis" options={tab(t('tabs.analysis'), 'chart')} />
      <Tabs.Screen name="body" options={tab(t('tabs.body'), 'body')} />
      <Tabs.Screen name="more" options={tab(t('tabs.more'), 'more')} />
    </Tabs>
  );
}
