import { DEFAULT_SCHEDULE, type Lang } from '@gym/core';
import { fmtDay, fmtTime, parseNum, type ThemePref } from '@gym/data';
import { useEffect, useState } from 'react';
import { Card, ChoiceRow, Field, Row, Screen, Section, Stepper, T, Toggle, Button } from '@/components/ui';
import { useGym, useSync } from '@/lib/gym';
import { LANG, t } from '@/lib/i18n';
import { readLocal, writeLocal } from '@/lib/local';
import { notificationsAllowed, notificationsSupported } from '@/lib/notify';
import { restartApp } from '@/lib/restart';
import { C, S } from '@/lib/theme';

const shift = (hm: string, delta: number) => {
  const [h, m] = hm.split(':').map(Number);
  const v = ((h ?? 0) * 60 + (m ?? 0) + delta + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};

export default function Settings() {
  const { d, gym, sync } = useGym();
  const s = useSync();
  const [height, setHeight] = useState(d.settings?.height_cm ? String(d.settings.height_cm) : '');
  const [birth, setBirth] = useState(d.prefs.birthYear ? String(d.prefs.birthYear) : '');
  useEffect(() => setHeight(d.settings?.height_cm ? String(d.settings.height_cm) : ''), [d.settings?.height_cm]);
  const schedule = { ...DEFAULT_SCHEDULE, ...(d.prefs.schedule ?? {}) };
  const theme: ThemePref = readLocal().theme ?? 'system';

  const setTheme = (v: ThemePref) => {
    if (v === theme) return;
    writeLocal({ theme: v });
    gym.updatePrefs({ theme: v });
    gym.store.flush();
    restartApp();
  };
  const setLanguage = (v: Lang) => {
    if (v === LANG) return;
    writeLocal({ lang: v });
    gym.updatePrefs({ lang: v });
    gym.store.flush();
    restartApp();
  };

  return (
    <Screen edges={[]}>
      <Section title={t('settings.training')}>
        <Card style={{ gap: S.md }}>
          <Stepper
            label={t('settings.weeklyGoal')}
            value={String(d.weeklyGoal)}
            onMinus={() => gym.updateSettings({ weekly_goal: Math.max(1, d.weeklyGoal - 1) })}
            onPlus={() => gym.updateSettings({ weekly_goal: Math.min(7, d.weeklyGoal + 1) })}
            hint={t('settings.weeklyGoalHint')}
          />
          <Toggle label={t('settings.gamification')} hint={t('settings.gamificationHint')} value={d.gamification} onChange={(v) => gym.updateSettings({ gamification: v })} />
        </Card>
      </Section>

      <Section title={t('settings.schedule')}>
        <Card style={{ gap: S.md }}>
          <Stepper label={t('settings.weekday')} value={schedule.weekday} onMinus={() => gym.updatePrefs({ schedule: { ...schedule, weekday: shift(schedule.weekday, -15) } })} onPlus={() => gym.updatePrefs({ schedule: { ...schedule, weekday: shift(schedule.weekday, 15) } })} />
          <Stepper label={t('settings.weekend')} value={schedule.weekend} onMinus={() => gym.updatePrefs({ schedule: { ...schedule, weekend: shift(schedule.weekend, -15) } })} onPlus={() => gym.updatePrefs({ schedule: { ...schedule, weekend: shift(schedule.weekend, 15) } })} />
          <T v="small">{t('settings.scheduleHint')}</T>
          {notificationsSupported ? (
            <>
              <T v="label">{t('settings.reminder')}</T>
              <ChoiceRow
                options={[0, 30, 60, 120].map((m) => ({ value: m, label: m ? t('settings.minBefore', { count: m }) : t('settings.off') }))}
                value={d.prefs.reminderMin ?? 0}
                onChange={async (m) => {
                  if (m > 0) await notificationsAllowed(true);
                  gym.updatePrefs({ reminderMin: m });
                }}
              />
              <Toggle
                label={t('settings.restAlerts')}
                hint={t('settings.restAlertsHint')}
                value={d.prefs.restAlerts !== false}
                onChange={async (v) => {
                  if (v) await notificationsAllowed(true);
                  gym.updatePrefs({ restAlerts: v });
                }}
              />
            </>
          ) : (
            <T v="small">{t('settings.webNoPush')}</T>
          )}
        </Card>
      </Section>

      <Section title={t('settings.profile')}>
        <Card style={{ gap: S.md }}>
          <T v="small">{t('settings.profileHint')}</T>
          <Field
            label={t('settings.height')}
            value={height}
            onChangeText={setHeight}
            onBlur={() => {
              const v = parseNum(height);
              gym.updateSettings({ height_cm: v != null && v > 100 && v < 250 ? Math.round(v) : null });
            }}
            keyboardType="number-pad"
            placeholder="180"
          />
          <T v="label">{t('settings.sex')}</T>
          <ChoiceRow
            options={[
              { value: 'm', label: t('settings.male') },
              { value: 'f', label: t('settings.female') },
            ]}
            value={d.prefs.sex ?? null}
            onChange={(v) => gym.updatePrefs({ sex: v as 'm' | 'f' })}
          />
          <Field
            label={t('settings.birthYear')}
            value={birth}
            onChangeText={setBirth}
            onBlur={() => {
              const v = parseNum(birth);
              gym.updatePrefs({ birthYear: v != null && v > 1920 && v < 2020 ? Math.round(v) : undefined });
            }}
            keyboardType="number-pad"
            placeholder="1995"
          />
        </Card>
      </Section>

      <Section title={t('settings.display')}>
        <Card style={{ gap: S.md }}>
          <T v="label">{t('settings.theme')}</T>
          <ChoiceRow
            options={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'dark', label: t('settings.themeDark') },
              { value: 'light', label: t('settings.themeLight') },
            ]}
            value={theme}
            onChange={(v) => setTheme(v as ThemePref)}
          />
          <T v="label">{t('settings.language')}</T>
          <ChoiceRow
            options={[
              { value: 'de', label: 'Deutsch' },
              { value: 'en', label: 'English' },
            ]}
            value={LANG}
            onChange={(v) => setLanguage(v as Lang)}
          />
          <T v="small">{t('settings.restartHint')}</T>
        </Card>
      </Section>

      <Section title={t('settings.sync')}>
        <Card>
          <T v="dim" color={s.status === 'error' ? C.bad : undefined}>
            {s.status === 'error' ? t('settings.syncError', { error: s.error ?? '' }) : s.status === 'offline' ? t('settings.syncOffline', { count: s.pending }) : s.lastSyncAt ? t('settings.syncLast', { when: `${fmtDay(s.lastSyncAt)} ${fmtTime(s.lastSyncAt)}` }) : t('settings.syncNever')}
          </T>
          <Row>
            <Button title={t('settings.syncNow')} variant="secondary" icon="sync" onPress={() => void sync.syncNow()} />
          </Row>
        </Card>
      </Section>
    </Screen>
  );
}
