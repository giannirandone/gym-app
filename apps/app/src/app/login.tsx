import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Logo } from '@/components/icons';
import { Button, Card, ChoiceRow, Field, Screen, T } from '@/components/ui';
import { LANG, t } from '@/lib/i18n';
import { writeLocal } from '@/lib/local';
import { restartApp } from '@/lib/restart';
import { supabase } from '@/lib/supabase';
import { C, S } from '@/lib/theme';

function explain(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return t('login.errCredentials');
  if (/email not confirmed/i.test(msg)) return t('login.errConfirm');
  if (/weak_password|password should be at least/i.test(msg)) return t('login.errPassword');
  if (/email_taken|already/i.test(msg)) return t('login.errTaken');
  if (/invalid_email/i.test(msg)) return t('login.errEmail');
  if (/rate limit/i.test(msg)) return t('login.errRate');
  if (/fetch|network|Failed to send/i.test(msg)) return t('login.errNetwork');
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
      const mail = email.trim();
      if (mode === 'up') {
        // accounts are created confirmed by the edge function, then we sign in right away
        const { data, error } = await supabase.functions.invoke('signup', { body: { email: mail, password } });
        const code = (data as { error?: string } | null)?.error ?? (error ? await errorCode(error) : null);
        if (code) {
          setMsg({ text: explain(code) });
          return;
        }
      }
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (error) setMsg({ text: explain(error.message) });
    } catch (e) {
      setMsg({ text: explain(String((e as Error).message ?? e)) });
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
            {t('login.tagline')}
          </T>
        </View>
        <Card style={{ gap: S.md }}>
          <T v="h2">{mode === 'in' ? t('login.signIn') : t('login.signUp')}</T>
          <Field label={t('login.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" />
          <Field label={t('login.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'} onSubmitEditing={submit} />
          {mode === 'up' ? <T v="small">{t('login.passwordHint')}</T> : null}
          {msg ? (
            <T v="dim" color={msg.ok ? C.good : C.bad}>
              {msg.text}
            </T>
          ) : null}
          <Button title={busy ? t('login.wait') : mode === 'in' ? t('login.signIn') : t('login.register')} onPress={submit} disabled={busy || !email || password.length < (mode === 'up' ? 8 : 6)} big />
          <Button
            title={mode === 'in' ? t('login.toSignUp') : t('login.toSignIn')}
            variant="ghost"
            onPress={() => {
              setMode(mode === 'in' ? 'up' : 'in');
              setMsg(null);
            }}
          />
        </Card>
        <View style={{ marginTop: S.lg, alignItems: 'center' }}>
          <ChoiceRow
            options={[
              { value: 'de', label: 'Deutsch' },
              { value: 'en', label: 'English' },
            ]}
            value={LANG}
            onChange={(v) => {
              if (v === LANG) return;
              writeLocal({ lang: v as 'de' | 'en' });
              restartApp();
            }}
          />
        </View>
        <T v="small" center style={{ marginTop: S.md }}>
          {t('login.privacy')}
        </T>
      </KeyboardAvoidingView>
    </Screen>
  );
}

async function errorCode(error: unknown): Promise<string> {
  // FunctionsHttpError carries the response; its body holds { error: code }
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = (await ctx.json()) as { error?: string };
      if (body?.error) return body.error;
    } catch {
      // fall through
    }
  }
  return String((error as Error).message ?? error);
}
