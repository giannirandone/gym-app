import type { Badge, NextBadge, StreakInfo } from '@gym/core';
import { fmtDate } from '@gym/data';
import { Pressable, Text, View } from 'react-native';
import { t } from '@/lib/i18n';
import { C, R, S } from '@/lib/theme';
import { Icon, type IconName } from './icons';
import { Progress, Row, T } from './ui';

const FAMILY_ICON: Record<Badge['family'], IconName> = { streak: 'flame', sessions: 'dumbbell', prs: 'trophy', volume: 'bolt', goal: 'target' };

/** Weeks in a row with the goal reached, plus the last 12 weeks as bars. */
export function StreakTile({ streak, onPress }: { streak: StreakInfo; onPress?: () => void }) {
  const weeks = [...streak.recent].reverse();
  const max = Math.max(streak.goal, ...weeks.map((w) => w.count), 1);
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [{ backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg, gap: S.md }, pressed && { opacity: 0.8 }]}>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="label">{t('streak.title')}</T>
          <Row gap={6} style={{ alignItems: 'baseline' }}>
            <Text style={{ color: C.text, fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{streak.current}</Text>
            <T v="dim">{t('streak.weeks', { count: streak.current })}</T>
          </Row>
          <T v="small">
            {t('streak.thisWeek', { done: streak.thisWeek, goal: streak.goal })}
            {streak.best > streak.current ? ` · ${t('streak.best', { count: streak.best })}` : ''}
          </T>
        </View>
        <Icon name="flame" size={26} color={streak.current > 0 ? C.accent : C.faint} />
      </Row>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 36 }} accessibilityLabel={t('streak.chart')}>
        {weeks.map((w, i) => {
          const reached = w.count >= streak.goal;
          const current = i === weeks.length - 1;
          return (
            <View key={w.week} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: `${Math.max(8, (w.count / max) * 100)}%`,
                  borderRadius: 3,
                  backgroundColor: reached ? C.accent : w.count > 0 ? C.accentSoft : C.surface3,
                  borderWidth: current ? 1 : 0,
                  borderColor: C.accent,
                }}
              />
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

export function BadgeChip({ badge }: { badge: Badge }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.surface2, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10, minWidth: 0 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={FAMILY_ICON[badge.family]} size={18} color={C.accent} />
      </View>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
          {badge.family === 'goal' ? badge.desc : badge.title}
        </Text>
        <Text style={{ color: C.dim, fontSize: 12 }} numberOfLines={1}>
          {fmtDate(badge.achievedAt)}
        </Text>
      </View>
    </View>
  );
}

export function NextBadgeRow({ next }: { next: NextBadge }) {
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6}>
          <Icon name={FAMILY_ICON[next.family]} size={16} color={C.dim} />
          <T v="small" color={C.text}>
            {next.title}
          </T>
        </Row>
        <T v="small">
          {next.current} / {next.target}
        </T>
      </Row>
      <Progress value={next.current / next.target} height={5} />
    </View>
  );
}
