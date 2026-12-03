import {
  bestE1rm,
  exerciseTrend,
  FFMI_MEDIAN_YOUNG,
  ffmi,
  groupBalance,
  groupName,
  groupSnapshots,
  isoWeek,
  MUSCLE_GROUPS,
  muscleName,
  navyBodyFat,
  RATE_RANGE,
  REFS,
  VOLUME_TARGET,
  volumeShade,
  vtaperSeries,
  waistToHeight,
  weeklyMuscleSets,
  type GoalSpec,
  type RefKey,
} from '@gym/core';
import { fmtDate, fmtDay, fmtMinutes, fmtMonthShort, fmtNum, fmtShortDate, latestMetric, metricTrend, trainingDayInfo, type DayInfo } from '@gym/data';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { BAND_COLOR, CalendarHeatmap, DAY_COLOR, Heatmap, LegendItem, LineChart, Radar, Sparkline, StepSlider, ZoomButton, ZoomModal } from '@/components/charts';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, Progress, Row, Screen, T } from '@/components/ui';
import { openUrl } from '@/lib/calendar';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { useGoalEvals, useLevers, useRatedMuscles } from '@/lib/insights';
import { C, R, S, WIDE } from '@/lib/theme';

const DAY = 86400000;
const GROUP_KEYS = MUSCLE_GROUPS.map((g) => g.key);

export default function Analysis() {
  const { d } = useGym();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const levers = useLevers(3);
  const goals = useGoalEvals();
  const ratedList = useRatedMuscles();
  const refsUsed = new Set<RefKey>(['acsm2026', 'dose', 'volume']);
  levers.forEach((l) => l.ref && refsUsed.add(l.ref));

  // ---------------------------------------------------------------- volume per muscle (calendar weeks)
  // rated muscles (focus and goal muscles) first and in color, the others neutral below
  const heat = useMemo(() => weeklyMuscleSets(d.records, d.meta, d.nowIso, 26), [d.records, d.meta, d.nowIso]);
  const heatRows = useMemo(() => {
    const byMuscle = new Map(heat.rows.map((r) => [r.muscle, r]));
    const top = ratedList.map((m) => byMuscle.get(m) ?? { muscle: m, weeks: new Array(heat.weekStarts.length).fill(0), avg4: 0 });
    const rest = heat.rows.filter((r) => !ratedList.includes(r.muscle) && r.weeks.some((v) => v > 0)).sort((a, b) => b.avg4 - a.avg4);
    return [...top.map((r) => ({ ...r, strong: true })), ...rest.map((r) => ({ ...r, strong: false }))];
  }, [heat, ratedList]);
  const weekRange = (w: string) => {
    const start = new Date(`${w}T12:00:00`);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 12);
    return `${fmtShortDate(start)} – ${fmtDate(end)}`;
  };
  const kw = (w: string) => isoWeek(`${w}T12:00:00`).week;
  const heatView = (weeks: number, cell?: number) => {
    const from = heat.weekStarts.length - weeks;
    const cols = heat.weekStarts.slice(from);
    const last = heat.weekStarts.length - 1;
    const isRunning = (c: number) => from + c === last;
    const running = (c: number) => (isRunning(c) ? ` · ${t('analysis.running')}` : '');
    const shade = (v: number, strong: boolean, c: number) => volumeShade(v, { rated: strong, running: isRunning(c) });
    return (
      <Heatmap
        rows={heatRows.map((r) => ({ key: r.muscle, label: muscleName(r.muscle), values: r.weeks.slice(from), strong: r.strong, right: fmtNum(r.avg4, 1) }))}
        columns={cols.map((w) => String(kw(w)))}
        columnsTitle={t('analysis.kwShort')}
        band={shade}
        cell={cell}
        colDetail={(c) => `${t('analysis.kw', { n: kw(cols[c]!) })} · ${weekRange(cols[c]!)}${running(c)}`}
        detail={(ri, c) => {
          const r = heatRows[ri]!;
          const v = r.weeks[from + c] ?? 0;
          const s = shade(v, r.strong, c);
          const why = s === 'open' ? t('bandWhy.open', { n: fmtNum(VOLUME_TARGET - v, 1) }) : t(`bandWhy.${s}`);
          return `${muscleName(r.muscle)} · ${t('analysis.kw', { n: kw(cols[c]!) })} (${weekRange(cols[c]!)}${running(c)}): ${t('analysis.hardSets', { n: fmtNum(v, 1) })} · ${why}`;
        }}
      />
    );
  };
  const heatLegend = (
    <Row wrap gap={S.md}>
      {(['low', 'moderate', 'target', 'high', 'open', 'other'] as const).map((b) => (
        <LegendItem key={b} color={BAND_COLOR[b]} outline={b === 'open'} label={t(`band.${b}`)} />
      ))}
    </Row>
  );

  // ---------------------------------------------------------------- octagon
  const snaps = useMemo(() => groupSnapshots(d.records, d.meta), [d.records, d.meta]);
  // an area is rated when it holds at least one rated muscle (the trunk usually does not)
  const groupRated = (k: string) => !!MUSCLE_GROUPS.find((g) => g.key === k)?.muscles.some((m) => ratedList.includes(m));
  const [snapPick, setSnapPick] = useState<number | null>(null);
  const snapIdx = snapPick ?? snaps.length - 1;
  const snap = snaps[snapIdx];
  const cmp = snap ? [...snaps].reverse().find((s) => Date.parse(s.startedAt) <= Date.parse(snap.startedAt) - 14 * DAY) : undefined;
  const radarView = (size: number) =>
    snap ? (
      <View style={{ gap: S.sm }}>
        <T style={{ fontWeight: '700' }}>{t('analysis.radarAt', { title: snap.title, date: fmtDay(snap.startedAt) })}</T>
        <View style={{ alignItems: 'center' }}>
          <Radar keys={GROUP_KEYS} values={snap.values} compare={cmp?.values ?? null} size={size} label={groupName} band={(v, k) => volumeShade(v, { rated: groupRated(k) })} />
        </View>
        {snaps.length > 1 ? <StepSlider count={snaps.length} index={snapIdx} onChange={setSnapPick} /> : null}
        <T v="small" color={C.text}>
          {t('analysis.radarFacts', {
            total: fmtNum(snap.total, 1),
            n10: GROUP_KEYS.filter((k) => (snap.values[k] ?? 0) >= 10).length,
            n4: GROUP_KEYS.filter((k) => (snap.values[k] ?? 0) < 4).length,
          })}
          {(() => {
            const b = groupBalance(snap.values);
            return b.upperPct != null && b.pushPct != null ? ` · ${t('analysis.radarBalance', { upper: b.upperPct, push: b.pushPct, pull: 100 - b.pushPct })}` : '';
          })()}
        </T>
        {cmp ? <T v="small">{t('analysis.radarCompare', { date: fmtDay(cmp.startedAt), total: fmtNum(cmp.total, 1) })}</T> : null}
        <T v="small">{t('analysis.radarHow')}</T>
      </View>
    ) : (
      <T v="dim">{t('analysis.radarNone')}</T>
    );

  // ---------------------------------------------------------------- training days
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const dayInfo = useMemo(() => trainingDayInfo(d, 371), [d.version]);
  const recentDays = [...dayInfo.values()].filter((x) => x.sessions.length && Date.parse(`${x.date}T12:00:00`) >= Date.parse(d.nowIso) - 182 * DAY);
  const perWeek = recentDays.length ? Math.round((recentDays.length / 26) * 10) / 10 : 0;
  const stars = recentDays.filter((x) => x.increases.length).length;
  const exName = (id: string) => d.exerciseById.get(id)?.name ?? t('exercise.fallback');
  const dayDetail = (date: string, info: DayInfo | undefined) => {
    const label = fmtDay(`${date}T12:00:00`);
    if (!info) return `${label} · ${t('days.none')}`;
    if (info.missed) return `${label} · ${t('days.missed')}`;
    const parts = [label, info.sessions.map((s) => s.title).join(' + ')];
    parts.push(info.planned != null ? t('days.share', { done: info.done, planned: info.planned, pct: Math.round((info.share ?? 0) * 100) }) : t('days.free', { n: info.workSets }));
    parts.push(t(`days.${info.color}`));
    if (info.increases.length) {
      const x = info.increases[0]!;
      parts.push(`★ ${exName(x.exerciseId)} ${fmtNum(x.load)} ${x.unit} × ${x.reps}${info.increases.length > 1 ? ` (+${info.increases.length - 1})` : ''}`);
    }
    return parts.join(' · ');
  };
  const weekdayLabels = t('days.weekdays').split(',');
  const daysView = (weeks: number, cell?: number) => (
    <CalendarHeatmap days={dayInfo} weeks={weeks} endIso={d.nowIso} detail={dayDetail} monthLabel={(x) => fmtMonthShort(x)} weekdayLabels={weekdayLabels} cell={cell} />
  );
  const daysLegend = (
    <>
      <Row wrap gap={S.md}>
        {(['blue', 'green', 'yellow', 'red'] as const).map((c) => (
          <LegendItem key={c} color={DAY_COLOR[c]} label={t(`days.${c}`)} />
        ))}
        <LegendItem star label={t('days.star')} />
      </Row>
      <T v="small">{t('days.how')}</T>
    </>
  );

  // ---------------------------------------------------------------- trends, sessions, body
  const trends = useMemo(() => {
    const out: { id: string; name: string; pct: number | null; last: number | null; spark: number[] }[] = [];
    for (const [exerciseId, perfs] of d.performances) {
      const m = d.meta.get(exerciseId);
      if (!m || m.trackingType !== 'weight_reps') continue;
      if (!perfs.some((p) => Date.parse(p.date) >= Date.parse(d.nowIso) - 56 * DAY)) continue;
      const tr = exerciseTrend(exerciseId, perfs, d.nowIso);
      const spark = [...perfs].reverse().slice(-8).map((p) => bestE1rm(p.sets)).filter((v): v is number => v != null);
      out.push({ id: exerciseId, name: m.name, pct: tr.pctPer4Weeks, last: tr.last, spark });
    }
    return out.sort((a, b) => (b.pct ?? -999) - (a.pct ?? -999));
  }, [d.performances, d.meta, d.nowIso]);

  const rated = d.doneSessions.filter((s) => s.rating != null);
  const timed = d.doneSessions.filter((s) => s.ended_at && (Date.parse(s.ended_at) - Date.parse(s.started_at)) / 60000 > 5 && (Date.parse(s.ended_at) - Date.parse(s.started_at)) / 60000 < 300);
  const lastRank = d.doneSessions[d.doneSessions.length - 1]?.summary?.ranking;
  const sessionCharts = (n: number, height: number) => {
    const r = rated.slice(-n);
    const tm = timed.slice(-n);
    return (
      <>
        {lastRank ? <T>{t('analysis.lastRank', { rank: lastRank.volumeRank, of: lastRank.of })}</T> : null}
        {r.length >= 2 ? (
          <>
            <T v="label">{t('analysis.rating')}</T>
            <LineChart
              height={height}
              series={[{ points: r.map((s) => ({ x: Date.parse(s.started_at), y: s.rating! })), color: C.accent, dots: true }]}
              yFmt={(v) => fmtNum(v, 1)}
              xFmt={(x) => fmtShortDate(new Date(x))}
              detail={(_, i) => t('analysis.ratingAt', { date: fmtDay(r[i]!.started_at), title: r[i]!.title, n: r[i]!.rating })}
            />
          </>
        ) : (
          <T v="small">{t('analysis.ratingNone')}</T>
        )}
        {tm.length >= 2 ? (
          <>
            <T v="label">{t('analysis.duration')}</T>
            <LineChart
              height={height}
              series={[{ points: tm.map((s) => ({ x: Date.parse(s.started_at), y: (Date.parse(s.ended_at!) - Date.parse(s.started_at)) / 60000 })), color: C.blue, dots: true }]}
              yFmt={(v) => fmtMinutes(v)}
              xFmt={(x) => fmtShortDate(new Date(x))}
              detail={(p, i) => t('analysis.durationAt', { date: fmtDay(tm[i]!.started_at), title: tm[i]!.title, min: fmtMinutes(p.y) })}
            />
          </>
        ) : null}
      </>
    );
  };

  const height = d.settings?.height_cm ?? null;
  const sex = d.prefs.sex ?? null;
  const waist = latestMetric(d, 'waist');
  const neck = latestMetric(d, 'neck');
  const hip = latestMetric(d, 'hip');
  const weightNow = d.weightTrend[d.weightTrend.length - 1]?.trend ?? null;
  const whtr = waist && height ? waistToHeight(Number(waist.value), height) : null;
  const bf = sex && height && waist && neck ? navyBodyFat(sex, height, Number(waist.value), Number(neck.value), hip ? Number(hip.value) : null) : null;
  const ffmiVal = bf != null && weightNow != null && height ? ffmi(weightNow, bf, height) : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vtaper = useMemo(() => vtaperSeries(metricTrend(d, 'shoulders'), metricTrend(d, 'waist')), [d.version]);
  const vGoal = d.goals.map((g) => g.params as GoalSpec).find((g) => g.kind === 'vtaper') as Extract<GoalSpec, { kind: 'vtaper' }> | undefined;
  if (whtr != null) refsUsed.add('whtr');
  if (bf != null) refsUsed.add('navy');
  if (ffmiVal != null) refsUsed.add('ffmi');
  if (d.prefs.phase === 'bulk') refsUsed.add('bulk');
  if (d.prefs.phase === 'cut') refsUsed.add('cut');

  // ---------------------------------------------------------------- cards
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
            {l.goal ? <Badge label={t('analysis.leverGoal', { goal: l.goal })} tone="accent" /> : null}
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
    <ChartSection
      icon="grid"
      title={t('analysis.volume')}
      sub={t('analysis.volumeSub')}
      zoom={() => (
        <>
          {heatView(26, 30)}
          {heatLegend}
          <T v="small">{t('analysis.volumeHow')}</T>
        </>
      )}
    >
      {heatView(8)}
      {heatLegend}
      <T v="small">{t('analysis.volumeHow')}</T>
      <RefLink k="acsm2026" />
      <RefLink k="dose" />
    </ChartSection>
  );

  const radarCard = (
    <ChartSection icon="radar" title={t('analysis.radar')} sub={t('analysis.radarSub')} zoom={() => radarView(Math.min(width - 64, 620))}>
      {radarView(Math.min((wide ? width / 2 - 120 : width - 64), 380))}
    </ChartSection>
  );

  const daysCard = (
    <ChartSection
      icon="calendar"
      title={t('analysis.days')}
      sub={t('analysis.daysSub', { avg: fmtNum(perWeek, 1), stars })}
      zoom={() => (
        <>
          {daysView(53, 16)}
          {daysLegend}
        </>
      )}
    >
      {daysView(26)}
      {daysLegend}
    </ChartSection>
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

  const sessionsCard = (
    <ChartSection icon="star" title={t('analysis.sessions')} sub={t('analysis.sessionsSub')} zoom={() => sessionCharts(200, 260)}>
      {sessionCharts(20, 140)}
    </ChartSection>
  );

  const vNow = vtaper[vtaper.length - 1]?.ratio ?? null;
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
        {vNow != null ? (
          <T>
            {t('analysis.vtaper', { v: fmtNum(vNow, 2) })}
            {vGoal ? t('analysis.vtaperGoal', { v: fmtNum(vGoal.target, 2) }) : ''}
          </T>
        ) : null}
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
            {radarCard}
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
          {radarCard}
          {daysCard}
          {strengthCard}
          {sessionsCard}
          {bodyCard}
          {sources}
        </View>
      )}
    </Screen>
  );
}

function SectionTitle({ icon, title, sub, right }: { icon: Parameters<typeof Icon>[0]['name']; title: string; sub?: string; right?: ReactNode }): ReactNode {
  return (
    <View style={{ gap: 2, marginTop: S.xs }}>
      <Row gap={S.sm} style={{ justifyContent: 'space-between' }}>
        <Row gap={S.sm} style={{ flex: 1 }}>
          <Icon name={icon} size={18} color={C.accent} />
          <T v="h3">{title}</T>
        </Row>
        {right}
      </Row>
      {sub ? <T v="small">{sub}</T> : null}
    </View>
  );
}

/** A chart card with the enlarge button in its header; the large view gets more history. */
function ChartSection({ icon, title, sub, zoom, children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; sub?: string; zoom?: () => ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: S.sm }}>
      <SectionTitle icon={icon} title={title} sub={sub} right={zoom ? <ZoomButton onPress={() => setOpen(true)} /> : null} />
      <Card>{children}</Card>
      {zoom ? (
        <ZoomModal visible={open} onClose={() => setOpen(false)} title={title}>
          {zoom()}
        </ZoomModal>
      ) : null}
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
