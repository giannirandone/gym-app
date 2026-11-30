import { bestE1rm, exerciseTrend, FFMI_MEDIAN_YOUNG, ffmi, muscleName, navyBodyFat, RATE_RANGE, REFS, trainingDays, volumeBand, waistToHeight, weeklyMuscleSets, type RefKey } from '@gym/core';
import { fmtDate, fmtMinutes, fmtNum, fmtShortDate, latestMetric } from '@gym/data';
import { useRouter } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { BAND_COLOR, CalendarHeatmap, Heatmap, LineChart, Sparkline } from '@/components/charts';
import { Icon } from '@/components/icons';
import { Button, Card, Progress, Row, Screen, T } from '@/components/ui';
import { openUrl } from '@/lib/calendar';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { useGoalEvals, useLevers } from '@/lib/insights';
import { C, R, S, WIDE } from '@/lib/theme';

export default function Analysis() {
  const { d } = useGym();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const levers = useLevers(3);
  const goals = useGoalEvals();
  const refsUsed = new Set<RefKey>(['volume']);
  levers.forEach((l) => l.ref && refsUsed.add(l.ref));

  const heat = useMemo(() => weeklyMuscleSets(d.records, d.meta, d.nowIso, 8), [d.records, d.meta, d.nowIso]);
  const heatRows = useMemo(() => {
    const byMuscle = new Map(heat.rows.map((r) => [r.muscle, r]));
    const focus = d.focus.map((m) => byMuscle.get(m) ?? { muscle: m, weeks: new Array(heat.weekStarts.length).fill(0), avg4: 0 });
    const rest = heat.rows.filter((r) => !d.focus.includes(r.muscle) && r.weeks.some((v) => v > 0)).sort((a, b) => b.avg4 - a.avg4);
    return [...focus.map((r) => ({ ...r, strong: true })), ...rest.map((r) => ({ ...r, strong: false }))];
  }, [heat, d.focus]);

  const trends = useMemo(() => {
    const out: { id: string; name: string; pct: number | null; last: number | null; spark: number[] }[] = [];
    for (const [exerciseId, perfs] of d.performances) {
      const m = d.meta.get(exerciseId);
      if (!m || m.trackingType !== 'weight_reps') continue;
      if (!perfs.some((p) => Date.parse(p.date) >= Date.parse(d.nowIso) - 56 * 86400000)) continue;
      const tr = exerciseTrend(exerciseId, perfs, d.nowIso);
      const spark = [...perfs].reverse().slice(-8).map((p) => bestE1rm(p.sets)).filter((v): v is number => v != null);
      out.push({ id: exerciseId, name: m.name, pct: tr.pctPer4Weeks, last: tr.last, spark });
    }
    return out.sort((a, b) => (b.pct ?? -999) - (a.pct ?? -999));
  }, [d.performances, d.meta, d.nowIso]);

  const days = useMemo(() => trainingDays(d.records, d.nowIso, 182), [d.records, d.nowIso]);
  const perWeek = days.size ? Math.round((days.size / 26) * 10) / 10 : 0;

  const rated = d.doneSessions.filter((s) => s.rating != null).slice(-20);
  const durations = d.doneSessions.filter((s) => s.ended_at).slice(-20).map((s) => ({ x: Date.parse(s.started_at), y: (Date.parse(s.ended_at!) - Date.parse(s.started_at)) / 60000 })).filter((p) => p.y > 5 && p.y < 300);
  const lastRank = d.doneSessions[d.doneSessions.length - 1]?.summary?.ranking;

  // body: only values that rest on measurements you have
  const height = d.settings?.height_cm ?? null;
  const sex = d.prefs.sex ?? null;
  const waist = latestMetric(d, 'waist');
  const neck = latestMetric(d, 'neck');
  const hip = latestMetric(d, 'hip');
  const weightNow = d.weightTrend[d.weightTrend.length - 1]?.trend ?? null;
  const whtr = waist && height ? waistToHeight(Number(waist.value), height) : null;
  const bf = sex && height && waist && neck ? navyBodyFat(sex, height, Number(waist.value), Number(neck.value), hip ? Number(hip.value) : null) : null;
  const ffmiVal = bf != null && weightNow != null && height ? ffmi(weightNow, bf, height) : null;
  if (whtr != null) refsUsed.add('whtr');
  if (bf != null) refsUsed.add('navy');
  if (ffmiVal != null) refsUsed.add('ffmi');
  if (d.prefs.phase === 'bulk') refsUsed.add('bulk');
  if (d.prefs.phase === 'cut') refsUsed.add('cut');

  const goalsCard = (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={S.sm}>
          <Icon name="target" size={18} color={C.accent} />
          <T v="label">{t('analysis.goals')}</T>
        </Row>
        <Pressable onPress={() => router.push('/goals')} hitSlop={8}>
          <T v="small" color={C.accentText}>
            {t('ui.edit')}
          </T>
        </Pressable>
      </Row>
      <T v="h3">{d.prefs.phase ? t(`phase.${d.prefs.phase}`) : t('analysis.noPhase')}</T>
      <T v="small">{t('analysis.focus', { list: d.focus.map(muscleName).join(', ') })}</T>
      {goals.length ? (
        goals.map(({ goal, title, ev }) => (
          <View key={goal.id} style={{ gap: 4, marginTop: S.xs }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ flex: 1, fontWeight: '600' }} numberOfLines={1}>
                {title}
              </T>
              <T v="small" color={ev.achieved ? C.good : C.dim}>
                {ev.achieved ? t('goals.reached') : `${Math.round(ev.progress * 100)} %`}
              </T>
            </Row>
            <Progress value={ev.progress} color={ev.achieved ? C.good : C.accent} height={6} />
          </View>
        ))
      ) : (
        <Button title={t('analysis.addGoal')} variant="secondary" icon="plus" onPress={() => router.push('/goals')} />
      )}
    </Card>
  );

  const leversCard = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="bolt" title={t('analysis.levers')} sub={t('analysis.leversSub')} />
      {levers.length ? (
        levers.map((l) => (
          <Card key={l.id}>
            <T v="h3">{l.title}</T>
            <T v="dim">{l.why}</T>
            <T style={{ fontWeight: '600' }}>{l.action}</T>
            {l.ref ? <RefLink k={l.ref} /> : null}
          </Card>
        ))
      ) : (
        <Card>
          <T v="dim">{d.records.length < 4 ? t('analysis.leversTooFew') : t('analysis.leversNone')}</T>
        </Card>
      )}
    </View>
  );

  const heatCard = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="grid" title={t('analysis.volume')} sub={t('analysis.volumeSub')} />
      <Card>
        <Heatmap
          rows={heatRows.map((r) => ({ key: r.muscle, label: muscleName(r.muscle), values: r.weeks, strong: r.strong, right: fmtNum(r.avg4, 1) }))}
          columns={heat.weekStarts.map((w) => fmtShortDate(`${w}T12:00:00`))}
          band={volumeBand}
        />
        <Row wrap gap={S.md} style={{ marginTop: S.xs }}>
          {(['low', 'moderate', 'target', 'high'] as const).map((b) => (
            <Row key={b} gap={6}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: BAND_COLOR[b] }} />
              <T v="small">{t(`band.${b}`)}</T>
            </Row>
          ))}
        </Row>
        <T v="small">{t('analysis.volumeHow')}</T>
        <RefLink k="volume" />
      </Card>
    </View>
  );

  const strengthCard = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="chart" title={t('analysis.strength')} sub={t('analysis.strengthSub')} />
      <Card>
        {trends.length ? (
          trends.map((x) => (
            <Pressable key={x.id} onPress={() => router.push(`/exercise/${x.id}`)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 8 }, pressed && { opacity: 0.6 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1} style={{ fontWeight: '600' }}>
                  {x.name}
                </T>
                <T v="small">{x.last != null ? `e1RM ${fmtNum(x.last, 1)} kg` : '–'}</T>
              </View>
              <Sparkline values={x.spark} color={x.pct != null && x.pct < 0 ? C.bad : C.accent} />
              <Text style={{ width: 64, textAlign: 'right', fontWeight: '800', fontVariant: ['tabular-nums'], color: x.pct == null ? C.faint : x.pct > 0 ? C.good : x.pct < 0 ? C.bad : C.dim }}>
                {x.pct == null ? '–' : `${x.pct > 0 ? '+' : ''}${fmtNum(x.pct, 1)} %`}
              </Text>
            </Pressable>
          ))
        ) : (
          <T v="dim">{t('analysis.strengthNone')}</T>
        )}
        <T v="small">{t('analysis.strengthHow')}</T>
      </Card>
    </View>
  );

  const daysCard = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="calendar" title={t('analysis.days')} sub={t('analysis.daysSub', { avg: fmtNum(perWeek, 1) })} />
      <Card>
        <CalendarHeatmap days={days} endIso={d.nowIso} />
      </Card>
    </View>
  );

  const sessionsCard = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="star" title={t('analysis.sessions')} sub={t('analysis.sessionsSub')} />
      <Card>
        {lastRank ? <T>{t('analysis.lastRank', { rank: lastRank.volumeRank, of: lastRank.of })}</T> : null}
        {rated.length >= 2 ? (
          <>
            <T v="label">{t('analysis.rating')}</T>
            <LineChart height={140} series={[{ points: rated.map((s) => ({ x: Date.parse(s.started_at), y: s.rating! })), color: C.accent, dots: true }]} yFmt={(v) => fmtNum(v, 1)} xFmt={(x) => fmtShortDate(new Date(x))} />
          </>
        ) : (
          <T v="small">{t('analysis.ratingNone')}</T>
        )}
        {durations.length >= 2 ? (
          <>
            <T v="label">{t('analysis.duration')}</T>
            <LineChart height={140} series={[{ points: durations, color: C.blue, dots: true }]} yFmt={(v) => fmtMinutes(v)} xFmt={(x) => fmtShortDate(new Date(x))} />
          </>
        ) : null}
      </Card>
    </View>
  );

  const bodyCard = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="body" title={t('analysis.body')} sub={t('analysis.bodySub')} />
      <Card onPress={() => router.push('/body')}>
        {d.weightRate ? (
          <T>
            {t('analysis.rate', { rate: `${d.weightRate.pctPerWeek > 0 ? '+' : ''}${fmtNum(d.weightRate.pctPerWeek, 2)}`, days: d.weightRate.days })}
            {d.prefs.phase && d.prefs.phase !== 'maintain' ? ` ${t('analysis.rateRange', { lo: fmtNum(RATE_RANGE[d.prefs.phase][0], 2), hi: fmtNum(RATE_RANGE[d.prefs.phase][1], 2) })}` : ''}
          </T>
        ) : (
          <T v="small">{t('analysis.rateNone')}</T>
        )}
        {whtr != null ? <T>{t('analysis.whtr', { v: fmtNum(whtr, 2), verdict: whtr < 0.5 ? t('analysis.whtrOk') : t('analysis.whtrHigh') })}</T> : null}
        {bf != null ? <T>{t('analysis.bf', { lo: fmtNum(Math.max(2, bf - 4), 0), hi: fmtNum(bf + 4, 0) })}</T> : null}
        {ffmiVal != null && sex ? <T>{t('analysis.ffmi', { v: fmtNum(ffmiVal, 1), median: fmtNum(FFMI_MEDIAN_YOUNG[sex], 1) })}</T> : null}
        {!height || !sex || !waist || !neck ? <T v="small">{t('analysis.bodyMissing')}</T> : null}
      </Card>
    </View>
  );

  const sources = (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon="link" title={t('analysis.sources')} sub={t('analysis.sourcesSub')} />
      <Card>
        {[...refsUsed].map((k) => (
          <RefLink key={k} k={k} long />
        ))}
      </Card>
    </View>
  );

  return (
    <Screen title={t('analysis.title')} subtitle={t('analysis.subtitle', { date: fmtDate(d.nowIso) })} maxWidth={wide ? WIDE : undefined}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: S.lg, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: S.lg }}>
            {goalsCard}
            {leversCard}
            {strengthCard}
          </View>
          <View style={{ flex: 1, gap: S.lg }}>
            {heatCard}
            {daysCard}
            {sessionsCard}
            {bodyCard}
            {sources}
          </View>
        </View>
      ) : (
        <View style={{ gap: S.lg }}>
          {goalsCard}
          {leversCard}
          {heatCard}
          {strengthCard}
          {daysCard}
          {sessionsCard}
          {bodyCard}
          {sources}
        </View>
      )}
    </Screen>
  );
}

function SectionTitle({ icon, title, sub }: { icon: Parameters<typeof Icon>[0]['name']; title: string; sub?: string }): ReactNode {
  return (
    <View style={{ gap: 2, marginTop: S.xs }}>
      <Row gap={S.sm}>
        <Icon name={icon} size={18} color={C.accent} />
        <T v="h3">{title}</T>
      </Row>
      {sub ? <T v="small">{sub}</T> : null}
    </View>
  );
}

function RefLink({ k, long }: { k: RefKey; long?: boolean }) {
  const r = REFS[k];
  const label = long ? `${r.short}: ${r.title}. ${r.source}` : `${t('analysis.source')}: ${r.short}`;
  if (!r.url) return <T v="small">{label}</T>;
  return (
    <Pressable onPress={() => openUrl(r.url)} style={({ pressed }) => [{ flexDirection: 'row', gap: 6, alignItems: 'flex-start', paddingVertical: 2, borderRadius: R.sm }, pressed && { opacity: 0.6 }]}>
      <Icon name="external" size={14} color={C.accentText} />
      <T v="small" color={C.accentText} style={{ flex: 1 }}>
        {label}
      </T>
    </Pressable>
  );
}
