import { supabase } from '@/lib/supabase';
import { t } from '@/lib/i18n';
import type { Session } from '@supabase/supabase-js';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '@/components/ui';
import { GymProvider, ReminderSync } from '@/lib/gym';
import { C, IS_DARK } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const base = IS_DARK ? DarkTheme : DefaultTheme;
const theme = {
  ...base,
  colors: { ...base.colors, background: C.bg, card: C.bg, primary: C.accent, text: C.text, border: C.border },
};

export default function RootLayout() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session !== undefined) SplashScreen.hideAsync().catch(() => undefined);
  }, [session]);

  if (session === undefined) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const stack = (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: C.bg },
        headerBackTitle: t('ui.back'),
      }}
    >
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="session/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="summary/[id]" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="history/[id]" options={{ title: t('titles.session') }} />
        <Stack.Screen name="exercise/[id]" options={{ title: t('titles.exercise') }} />
        <Stack.Screen name="routine/[id]" options={{ title: t('titles.routine') }} />
        <Stack.Screen name="routines" options={{ title: t('titles.routines') }} />
        <Stack.Screen name="exercises" options={{ title: t('titles.exercises') }} />
        <Stack.Screen name="exercise-new" options={{ title: t('titles.exerciseNew') }} />
        <Stack.Screen name="absences" options={{ title: t('titles.absences') }} />
        <Stack.Screen name="settings" options={{ title: t('titles.settings') }} />
        <Stack.Screen name="goals" options={{ title: t('titles.goals') }} />
        <Stack.Screen name="badges" options={{ title: t('titles.badges') }} />
        <Stack.Screen name="import" options={{ title: t('titles.import') }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );

  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <StatusBar style={IS_DARK ? 'light' : 'dark'} />
        {session ? (
          <GymProvider session={session}>
            {stack}
            <ReminderSync />
            <ToastHost />
          </GymProvider>
        ) : (
          stack
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
