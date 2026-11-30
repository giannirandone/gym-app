import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Logo } from '@/components/icons';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { C, S } from '@/lib/theme';

function german(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort stimmt nicht.';
  if (/email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst den Link in deiner E-Mail.';
  if (/password should be at least/i.test(msg)) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (/rate limit/i.test(msg)) return 'Zu viele Versuche. Bitte kurz warten.';
  if (/nur ein Konto|nicht freigeschaltet|Database error saving new user/i.test(msg)) return 'Registrierung ist hier nur für dein freigeschaltetes Konto möglich.';
  if (/fetch|network/i.test(msg)) return 'Keine Verbindung. Prüfe dein Internet.';
  return msg;
}

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);

  const submit = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setMsg({ text: german(error.message) });
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) setMsg({ text: german(error.message) });
        else if (!data.session) {
          // freigeschaltete Adressen sind sofort bestätigt: direkt anmelden
          const login = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (login.error) {
            setMsg({ ok: true, text: 'Fast geschafft: Öffne den Bestätigungslink in deiner E-Mail. Die Seite danach darf leer bleiben. Dann hier anmelden.' });
            setMode('in');
          }
        }
      }
    } catch (e) {
      setMsg({ text: german(String((e as Error).message ?? e)) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ alignItems: 'center', gap: S.sm, marginTop: S.xxl, marginBottom: S.xl }}>
          <Logo size={72} />
          <T v="title">Gym</T>
          <T v="dim" center>
            Dein Training, deine Progression.
          </T>
        </View>
        <Card style={{ gap: S.md }}>
          <T v="h2">{mode === 'in' ? 'Anmelden' : 'Konto erstellen'}</T>
          <Field label="E-Mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" />
          <Field label="Passwort" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'} onSubmitEditing={submit} />
          {msg ? <T v="dim" color={msg.ok ? C.good : C.bad}>{msg.text}</T> : null}
          <Button title={busy ? 'Moment …' : mode === 'in' ? 'Anmelden' : 'Registrieren'} onPress={submit} disabled={busy || !email || password.length < 6} big />
          <Button
            title={mode === 'in' ? 'Noch kein Konto? Registrieren' : 'Schon registriert? Anmelden'}
            variant="ghost"
            onPress={() => {
              setMode(mode === 'in' ? 'up' : 'in');
              setMsg(null);
            }}
          />
        </Card>
        <T v="small" center style={{ marginTop: S.lg }}>
          Beim ersten Login übernimmt die App deine Hevy-Historie.
        </T>
      </KeyboardAvoidingView>
    </Screen>
  );
}
