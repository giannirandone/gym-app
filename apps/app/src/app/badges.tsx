import { View } from 'react-native';
import { BadgeChip, NextBadgeRow, StreakTile } from '@/components/Gamification';
import { Card, Empty, Screen, Section, T } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { useBadges } from '@/lib/insights';
import { S } from '@/lib/theme';

export default function Badges() {
  const { d } = useGym();
  const { earned, next } = useBadges();
  return (
    <Screen edges={[]}>
      <StreakTile streak={d.streak} />
      <Section title={t('badges.next')}>
        <Card style={{ gap: S.md }}>
          {next.map((n) => (
            <NextBadgeRow key={n.family} next={n} />
          ))}
          <T v="small">{t('badges.how')}</T>
        </Card>
      </Section>
      <Section title={t('badges.earned', { count: earned.length })}>
        {earned.length ? (
          <View style={{ gap: S.sm }}>
            {earned.map((b) => (
              <BadgeChip key={b.id} badge={b} />
            ))}
          </View>
        ) : (
          <Empty icon="medal" text={t('badges.none')} />
        )}
      </Section>
    </Screen>
  );
}
