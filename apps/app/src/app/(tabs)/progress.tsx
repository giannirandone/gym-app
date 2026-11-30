import { MUSCLE_DE, PRIORITY_MUSCLES, setsPerMuscle } from '@gym/core';
import { e1rmSeries, fmtNum, fmtRelativeDay, plural, sessionsPerWeek } from '@gym/data';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Bars, HBars } from '@/components/charts';
import { Icon } from '@/components/icons';
import { Card, Chip, Empty, ListRow, Row, Screen, Section, T } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { C, S } from '@/lib/theme';

const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
/** Month name under the first week of each month, empty otherwise. */
function monthStart(ymd: string): string {
  const [, m, d] = ymd.split('-').map(Number);
  return (d ?? 1) <= 7 ? MON[(m ?? 1) - 1]! : '';
}

export default function Progress() {
  const { d } = useGym();
  const router = useRouter();
  const [range, setRange] = useState<7 | 28>(7);
  const now = new Date();

  const weeks = useMemo(() => sessionsPerWeek(d, 12, now), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const muscles = useMemo(() => {
    const from = new Date(now.getTime() - range * 86400000).toISOString();
    const m = setsPerMuscle(d.records, d.meta, from, now.toISOString());
    const keys = new Set([...PRIORITY_MUSCLES, ...m.keys()]);
    keys.delete('cardio');
    return [...keys]
      .map((k) => ({ label: MUSCLE_DE[k] ?? k, value: Math.round(((m.get(k) ?? 0) / (range / 7)) * 10) / 10, highlight: PRIORITY_MUSCLES.includes(k) }))
      .sort((a, b) => b.value - a.value);
  }, [d, range]); // eslint-disable-line react-hooks/exhaustive-deps

  const exercises = useMemo(() => {
    return d.exercises
      .map((ex) => {
        const perfs = d.performances.get(ex.id) ?? [];
        if (!perfs.length) return null;
        const series = e1rmSeries(d, ex.id);
        const cur = series[series.length - 1]?.value ?? null;
        const ref = series.length > 4 ? series[series.length - 5]!.value : (series[0]?.value ?? null);
        const trend = cur != null && ref != null && ref > 0 ? Math.round(((cur - ref) / ref) * 100) : null;
        return { ex, last: perfs[0]!.date, count: perfs.length, cur, trend };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => (a.last < b.last ? 1 : -1));
  }, [d]);

  const month = d.doneSessions.filter((s) => Date.parse(s.started_at) > now.getTime() - 30 * 86400000).length;
  const prs30 = d.doneSessions
    .filter((s) => Date.parse(s.started_at) > now.getTime() - 30 * 86400000)
    .reduce((n, s) => n + (s.summary?.prs.length ?? 0), 0);

  return (
    <Screen title="Fortschritt">
      <Row gap={S.sm}>
        <Card style={{ flex: 1 }}>
          <T v="label">SERIE</T>
          <Row gap={6}>
            <Icon name="flame" size={20} color={d.streak.current ? C.accent : C.faint} />
            <T v="h2">{plural(d.streak.current, 'Woche', 'Wochen')}</T>
          </Row>
        </Card>
        <Card style={{ flex: 1 }}>
          <T v="label">30 TAGE</T>
          <T v="h2">{plural(month, 'Training', 'Trainings')}</T>
          {prs30 ? <T v="small">{plural(prs30, 'Rekord', 'Rekorde')}</T> : null}
        </Card>
      </Row>

      <Section title="TRAININGS PRO WOCHE">
        <Card>
          <Bars data={weeks.map((w) => ({ label: monthStart(w.week), value: w.count }))} goal={d.weeklyGoal} />
          <T v="small">Letzte 12 Wochen. Gestrichelt: dein Wochenziel ({d.weeklyGoal}).</T>
        </Card>
      </Section>

      <Section
        title="HARTE SÄTZE PRO MUSKEL"
        right={
          <Row gap={6}>
            <Chip label="7 Tage" selected={range === 7} onPress={() => setRange(7)} />
            <Chip label="Ø 4 Wochen" selected={range === 28} onPress={() => setRange(28)} />
          </Row>
        }
      >
        <Card>
          {muscles.length ? <HBars rows={muscles} target={[10, 20]} /> : <Empty text="Noch keine Sätze in diesem Zeitraum." />}
          <T v="small">Pro Woche. Hauptmuskel zählt 1, Nebenmuskel 0,5. Grüner Bereich: grobe Orientierung von 10 bis 20 Sätzen. Orange: deine Schwerpunkte.</T>
        </Card>
      </Section>

      <Section title="ÜBUNGEN">
        <Card style={{ paddingVertical: S.xs }}>
          {exercises.length ? null : <Empty text="Noch keine Übungen mit Sätzen." />}
          {exercises.map((x, i) => (
            <View key={x.ex.id} style={i ? { borderTopWidth: 1, borderTopColor: C.border } : null}>
              <ListRow
                title={x.ex.name}
                subtitle={`${fmtRelativeDay(x.last)} · ${plural(x.count, 'Training', 'Trainings')}${x.cur != null ? ` · 1RM ≈ ${fmtNum(x.cur, 1)} kg` : ''}`}
                right={
                  x.trend != null && x.trend !== 0 ? (
                    <T v="small" color={x.trend > 0 ? C.good : C.bad}>
                      {x.trend > 0 ? '+' : ''}
                      {x.trend} %
                    </T>
                  ) : null
                }
                onPress={() => router.push(`/exercise/${x.ex.id}`)}
              />
            </View>
          ))}
        </Card>
        <T v="small">1RM: geschätztes Maximum aus Gewicht und Wiederholungen (Epley). Trend: im Vergleich zu vier Trainings davor.</T>
      </Section>
    </Screen>
  );
}

