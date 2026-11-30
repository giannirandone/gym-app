import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { startTour } from '@/components/Tour';
import { Card, Confirm, ListRow, Screen, Section, T } from '@/components/ui';
import { useGym, useSync } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { useBadges } from '@/lib/insights';

export default function More() {
  const { d, email, signOut } = useGym();
  const s = useSync();
  const router = useRouter();
  const badges = useBadges();
  const [logout, setLogout] = useState(false);
  const build = (Constants.expoConfig?.extra as { build?: number } | undefined)?.build;

  return (
    <Screen title={t('more.title')}>
      <Section title={t('more.training')}>
        <Card>
          <ListRow icon="dumbbell" title={t('more.routines')} subtitle={t('more.routinesSub', { count: d.activeRoutines.length })} onPress={() => router.push('/routines')} />
          <ListRow icon="grid" title={t('more.exercises')} subtitle={t('more.exercisesSub', { count: d.exercises.length })} onPress={() => router.push('/exercises')} />
          <ListRow icon="pause" title={t('more.absences')} subtitle={t('more.absencesSub')} onPress={() => router.push('/absences')} />
        </Card>
      </Section>
      <Section title={t('more.goals')}>
        <Card>
          <ListRow icon="target" title={t('more.goalsRow')} subtitle={t('more.goalsSub', { count: d.goals.length })} onPress={() => router.push('/goals')} />
          <ListRow icon="medal" title={t('more.badges')} subtitle={t('more.badgesSub', { count: badges.earned.length })} onPress={() => router.push('/badges')} />
        </Card>
      </Section>
      <Section title={t('more.data')}>
        <Card>
          <ListRow icon="upload" title={t('more.import')} subtitle={t('more.importSub')} onPress={() => router.push('/import')} />
        </Card>
      </Section>
      <Section title={t('more.app')}>
        <Card>
          <ListRow icon="gear" title={t('more.settings')} subtitle={t('more.settingsSub')} onPress={() => router.push('/settings')} />
          <ListRow icon="info" title={t('more.intro')} onPress={() => router.push('/onboarding')} />
          <ListRow
            icon="play"
            title={t('more.tour')}
            onPress={() => {
              router.navigate('/');
              setTimeout(startTour, 400);
            }}
          />
          <ListRow icon="body" title={email ?? '–'} subtitle={t('more.logout')} onPress={() => setLogout(true)} />
        </Card>
        <T v="small" center>
          Gym {Constants.expoConfig?.version ?? ''}
          {build ? ` (Build ${build})` : ''}
        </T>
      </Section>
      <Confirm
        visible={logout}
        onClose={() => setLogout(false)}
        title={t('more.logoutTitle')}
        text={s.pending ? t('more.logoutPending', { count: s.pending }) : t('more.logoutText')}
        confirm={t('more.logout')}
        danger
        onConfirm={() => void signOut()}
      />
    </Screen>
  );
}
