import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, Logo, type IconName } from '@/components/icons';
import { startTour } from '@/components/Tour';
import { Button, ChoiceRow, Row, T } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { LANG, t } from '@/lib/i18n';
import { readLocal, writeLocal } from '@/lib/local';
import { restartApp } from '@/lib/restart';
import { C, MAX_WIDTH, R, S } from '@/lib/theme';

/** Short introduction for new accounts: language and design first, then four slides. Skippable. */
export default function Onboarding() {
  const { d, gym } = useGym();
  const router = useRouter();
  const [i, setI] = useState(0);
  const theme = readLocal().theme ?? 'system';

  const done = (then?: 'tour' | 'routine') => {
    gym.updatePrefs({ onboardingDone: true, lang: LANG });
    if (router.canGoBack()) router.back();
    else router.replace('/');
    if (then === 'tour') setTimeout(startTour, 500);
    if (then === 'routine') setTimeout(() => router.push('/routines'), 300);
  };

  const slides: { icon: IconName | null; title: string; body: ReactNode }[] = [
    {
      icon: null,
      title: t('onb.welcome'),
      body: (
        <View style={{ gap: S.md }}>
          <T v="dim">{t('onb.welcomeText')}</T>
          <T v="label">{t('settings.language')}</T>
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
          <T v="label">{t('settings.theme')}</T>
          <ChoiceRow
            options={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'dark', label: t('settings.themeDark') },
              { value: 'light', label: t('settings.themeLight') },
            ]}
            value={theme}
            onChange={(v) => {
              if (v === theme) return;
              writeLocal({ theme: v as 'system' | 'dark' | 'light' });
              restartApp();
            }}
          />
        </View>
      ),
    },
    { icon: 'chart', title: t('onb.numbersTitle'), body: <T v="dim">{t('onb.numbersText')}</T> },
    {
      icon: 'check',
      title: t('onb.logTitle'),
      body: (
        <View style={{ gap: S.md }}>
          <T v="dim">{t('onb.logText')}</T>
          <MockRow />
          <T v="small">{t('onb.logExtras')}</T>
        </View>
      ),
    },
    { icon: 'target', title: t('onb.analysisTitle'), body: <T v="dim">{t('onb.analysisText')}</T> },
    {
      icon: 'play',
      title: t('onb.goTitle'),
      body: (
        <View style={{ gap: S.sm }}>
          <T v="dim">{d.activeRoutines.length ? t('onb.goText') : t('onb.goTextNew')}</T>
          {d.activeRoutines.length ? <Button title={t('onb.tour')} icon="play" onPress={() => done('tour')} /> : <Button title={t('onb.createRoutine')} icon="plus" onPress={() => done('routine')} />}
        </View>
      ),
    },
  ];
  const s = slides[i]!;
  const last = i === slides.length - 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: S.lg, gap: S.lg }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            {slides.map((_, k) => (
              <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? C.accent : C.surface3 }} />
            ))}
          </Row>
          <Pressable onPress={() => done()} hitSlop={10}>
            <Text style={{ color: C.dim, fontWeight: '700', fontSize: 15 }}>{t('onb.skip')}</Text>
          </Pressable>
        </Row>
        <View style={{ flex: 1, justifyContent: 'center', gap: S.lg }}>
          <View style={{ width: 64, height: 64, borderRadius: R.lg, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>{s.icon ? <Icon name={s.icon} size={32} color={C.accent} /> : <Logo size={44} />}</View>
          <T v="title">{s.title}</T>
          {s.body}
        </View>
        <Row>
          {i > 0 ? <Button title={t('onb.back')} variant="secondary" onPress={() => setI(i - 1)} /> : null}
          <Button title={last ? t('onb.finish') : t('onb.next')} flex onPress={() => (last ? done() : setI(i + 1))} big />
        </Row>
      </View>
    </SafeAreaView>
  );
}

/** Static example of one set row, as it looks in the gym */
function MockRow() {
  const cell = (text: string, strong = false) => (
    <View style={{ width: 62, height: 38, borderRadius: R.sm, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: strong ? C.text : C.faint, fontWeight: '700', fontSize: 16 }}>{text}</Text>
    </View>
  );
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: R.md, padding: S.md, gap: 6, borderWidth: 1, borderColor: C.border }}>
      <Text style={{ color: C.accentText, fontWeight: '800', fontSize: 16 }}>{t('onb.mockExercise')}</Text>
      <Row gap={6}>
        <Text style={{ width: 24, color: C.dim, fontWeight: '800', textAlign: 'center' }}>1</Text>
        <Text style={{ flex: 1, color: C.faint }}>50 × 12</Text>
        {cell('55')}
        {cell('10')}
        <View style={{ width: 42, height: 38, borderRadius: R.sm, backgroundColor: C.good, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={20} color={C.onAccent} strokeWidth={2.6} />
        </View>
      </Row>
      <Text style={{ color: C.dim, fontSize: 12 }}>{t('onb.mockHint')}</Text>
    </View>
  );
}
