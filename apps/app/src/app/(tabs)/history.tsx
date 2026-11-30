import { sessionVolumeKg } from '@gym/core';
import { fmtMinutes, fmtMonth, fmtTime, fmtVolume } from '@gym/data';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Button, Card, Empty, Row, Screen, Section, T } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C, R, S } from '@/lib/theme';

export default function History() {
  const { d } = useGym();
  const router = useRouter();
  const [limit, setLimit] = useState(40);
  const done = d.sessions.filter((s) => s.status === 'done');
  const shown = done.slice(0, limit);
  const wd = t('history.weekdays').split(',');

  const groups: { month: string; items: typeof shown }[] = [];
  for (const s of shown) {
    const m = fmtMonth(s.started_at);
    const g = groups[groups.length - 1];
    if (g && g.month === m) g.items.push(s);
    else groups.push({ month: m, items: [s] });
  }

  return (
    <Screen title={t('history.title')} subtitle={t('history.count', { count: done.length })}>
      {!done.length ? <Empty icon="history" text={t('history.empty')} /> : null}
      {groups.map((g) => (
        <Section key={g.month} title={g.month.toUpperCase()}>
          {g.items.map((s) => {
            const rec = d.recordById.get(s.id);
            const perfs = rec?.performances ?? [];
            const work = perfs.reduce((n, p) => n + p.sets.filter((x) => x.kind === 'normal' || x.kind === 'failure').length, 0);
            const dur = s.ended_at ? (Date.parse(s.ended_at) - Date.parse(s.started_at)) / 60000 : null;
            const prs = (d.sessionExercises.get(s.id) ?? []).reduce((n, se) => n + (d.setsBySe.get(se.id) ?? []).filter((x) => x.is_pr).length, 0);
            const dt = new Date(s.started_at);
            return (
              <Card key={s.id} onPress={() => router.push(`/history/${s.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
                <View style={{ width: 48, alignItems: 'center', paddingVertical: 4, borderRadius: R.md, backgroundColor: C.surface2 }}>
                  <Text style={{ color: C.text, fontSize: 20, fontWeight: '800' }}>{dt.getDate()}</Text>
                  <Text style={{ color: C.dim, fontSize: 12 }}>{wd[dt.getDay()]}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="h3" numberOfLines={1}>
                    {s.title}
                  </T>
                  <T v="small">
                    {fmtTime(s.started_at)} · {fmtMinutes(dur)} · {t('history.sets', { count: work })} · {fmtVolume(sessionVolumeKg(perfs))}
                  </T>
                </View>
                {s.rating ? (
                  <Row gap={2}>
                    <Icon name="starFilled" size={15} color={C.warn} />
                    <T v="small">{s.rating}</T>
                  </Row>
                ) : null}
                {prs ? (
                  <Row gap={4}>
                    <Icon name="trophy" size={18} color={C.warn} />
                    <T v="small" color={C.warn}>
                      {prs}
                    </T>
                  </Row>
                ) : null}
              </Card>
            );
          })}
        </Section>
      ))}
      {done.length > limit ? <Button title={t('history.older')} variant="secondary" onPress={() => setLimit(limit + 40)} /> : null}
    </Screen>
  );
}
