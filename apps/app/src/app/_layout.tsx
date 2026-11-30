import { supabase } from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '@/components/ui';
import { GymProvider } from '@/lib/gym';
import { C } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.accent, text: C.text, border: C.border },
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
        headerBackTitle: 'Zurück',
      }}
    >
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="session/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="summary/[id]" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="history/[id]" options={{ title: 'Training' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: 'Übung' }} />
        <Stack.Screen name="routine/[id]" options={{ title: 'Routine bearbeiten' }} />
        <Stack.Screen name="exercises" options={{ title: 'Übungen' }} />
        <Stack.Screen name="exercise-new" options={{ title: 'Neue Übung' }} />
        <Stack.Screen name="absences" options={{ title: 'Abwesenheiten' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );

  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        {session ? (
          <GymProvider session={session}>
            {stack}
            <ToastHost />
          </GymProvider>
        ) : (
          stack
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
