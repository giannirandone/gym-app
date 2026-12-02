import { FFMI_MEDIAN_YOUNG, ffmi, navyBodyFat, RATE_RANGE, vtaperSeries, waistToHeight, type GoalSpec } from '@gym/core';
import { fmtDay, fmtNum, fmtShortDate, latestMetric, localDate, metricDef, metricTrend, METRICS, parseNum, type MetricRow } from '@gym/data';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LineChart, PERIODS, ZoomButton, ZoomModal, type PeriodKey } from '@/components/charts';
import { DayPicker } from '@/components/DayPicker';
import { Icon } from '@/components/icons';
import { Button, Card, Chip, Field, IconButton, ListRow, Row, Screen, Sheet, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { metricLabel } from '@/lib/insights';
import { C, S } from '@/lib/theme';

const OTHER = METRICS.filter((m) => m.category === 'body' && !['weight', 'waist'].includes(m.kind)).map((m) => m.kind);
const DAY = 86400000;

export default function Body() {
  const { d } = useGym();
  const router = useRouter();
  const [sheet, setSheet] = useState<string | null>(null);
  const height = d.settings?.height_cm ?? null;
  const sex = d.prefs.sex ?? null;
  const waist = latestMetric(d, 'waist');
  const neck = latestMetric(d, 'neck');
  const hip = latestMetric(d, 'hip');
  const weightNow = d.weightTrend[d.weightTrend.length - 1]?.trend ?? null;
  const bf = sex && height && waist && neck ? navyBodyFat(sex, height, Number(waist.value), Number(neck.value), hip ? Number(hip.value) : null) : null;
  const whtr = waist && height ? waistToHeight(Number(waist.value), height) : null;
  const ffmiVal = bf != null && weightNow != null && height ? ffmi(weightNow, bf, height) : null;
  const missing = [!height ? t('body.missingHeight') : null, !sex ? t('body.missingSex') : null, !waist ? metricLabel('waist') : null, !neck ? metricLabel('neck') : null, sex === 'f' && !hip ? metricLabel('hip') : null].filter(Boolean);

  const sleep = d.metrics.get('sleep_hours') ?? [];
  const since14 = localDate(new Date(Date.now() - 14 * 86400000));
  const sleep14 = sleep.filter((m) => m.local_date >= since14);
  const sleepAvg = sleep14.length ? sleep14.reduce((a, m) => a + Number(m.value), 0) / sleep14.length : null;

  return (
    <Screen title={t('body.title')} subtitle={t('body.subtitle')}>
      <TrendCard kind="weight" onAdd={() => setSheet('weight')} rateNote />
      <TrendCard kind="waist" onAdd={() => setSheet('waist')} compact />
      <VTaperCard onMeasure={(k) => setSheet(k)} />

      <Card>
        <T v="label">{t('body.estimates')}</T>
        {whtr != null ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ flex: 1 }}>{t('body.whtr')}</T>
            <T style={{ fontWeight: '800' }} color={whtr < 0.5 ? C.good : C.warn}>
              {fmtNum(whtr, 2)}
            </T>
          </Row>
        ) : null}
        {bf != null ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T>{t('body.bf')}</T>
            <T style={{ fontWeight: '800' }}>
              {fmtNum(Math.max(2, bf - 4), 0)}–{fmtNum(bf + 4, 0)} %
            </T>
          </Row>
        ) : null}
        {ffmiVal != null && sex ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T>{t('body.ffmi')}</T>
            <T style={{ fontWeight: '800' }}>
              {fmtNum(ffmiVal, 1)} <Text style={{ color: C.dim, fontWeight: '500' }}>({t('body.median', { v: fmtNum(FFMI_MEDIAN_YOUNG[sex], 1) })})</Text>
            </T>
          </Row>
        ) : null}
        <T v="small">{t('body.estimatesHow')}</T>
        {missing.length ? (
          <>
            <T v="small" color={C.warn}>
              {t('body.missing', { list: missing.join(', ') })}
            </T>
            <Row wrap>
              {!height || !sex ? <Button title={t('body.toSettings')} variant="secondary" onPress={() => router.push('/settings')} /> : null}
              {!neck ? <Button title={t('body.addNeck')} variant="secondary" onPress={() => setSheet('neck')} /> : null}
              {sex === 'f' && !hip ? <Button title={t('body.addHip')} variant="secondary" onPress={() => setSheet('hip')} /> : null}
            </Row>
          </>
        ) : null}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={S.sm}>
            <Icon name="moon" size={18} color={C.blue} />
            <T v="label">{t('body.sleep')}</T>
          </Row>
          <Pressable onPress={() => setSheet('sleep_hours')} hitSlop={8}>
            <T v="small" color={C.accentText}>
              + {t('body.add')}
            </T>
          </Pressable>
        </Row>
        {sleepAvg != null ? <T>{t('body.sleepAvg', { h: fmtNum(sleepAvg, 1), n: sleep14.length })}</T> : <T v="small">{t('body.sleepNone')}</T>}
      </Card>

      <Card>
        <T v="label">{t('body.more')}</T>
        {OTHER.map((k) => {
          const last = latestMetric(d, k);
          return <ListRow key={k} title={metricLabel(k)} subtitle={last ? `${fmtNum(Number(last.value), 1)} ${metricDef(k).unit} · ${fmtDay(last.local_date + 'T12:00:00')}` : t('body.noValue')} onPress={() => setSheet(k)} />;
        })}
      </Card>

      <Card onPress={() => router.push('/import')}>
        <Row gap={S.sm}>
          <Icon name="upload" size={20} color={C.accent} />
          <T v="h3" style={{ flex: 1 }}>
            {t('body.import')}
          </T>
          <Icon name="right" size={18} color={C.faint} />
        </Row>
        <T v="small">{t('body.importHint')}</T>
      </Card>

      <MetricSheet kind={sheet} onClose={() => setSheet(null)} />
    </Screen>
  );
}

function TrendCard({ kind, onAdd, compact, rateNote }: { kind: string; onAdd: () => void; compact?: boolean; rateNote?: boolean }) {
  const { d } = useGym();
  const [period, setPeriod] = useState<PeriodKey>('3m');
  const [zoom, setZoom] = useState(false);
  const def = metricDef(kind);
  const series = useMemo(() => metricTrend(d, kind), [d, kind]);
  const last = series[series.length - 1];
  const rate = kind === 'weight' ? d.weightRate : null;
  const phase = d.prefs.phase;
  const chart = (p: PeriodKey, h: number) => {
    const from = localDate(new Date(Date.now() - PERIODS.find((x) => x.key === p)!.days * DAY));
    const shown = series.filter((x) => x.date >= from);
    if (shown.length < 2) return null;
    return (
      <LineChart
        height={h}
        series={[
          { points: shown.map((x) => ({ x: Date.parse(x.date + 'T12:00:00'), y: x.value })), color: C.faint, dots: true, strokeWidth: 0 },
          { points: shown.map((x) => ({ x: Date.parse(x.date + 'T12:00:00'), y: x.trend })), color: C.accent, strokeWidth: 3 },
        ]}
        yFmt={(v) => fmtNum(v, def.decimals)}
        xFmt={(x) => fmtShortDate(new Date(x))}
        detail={(_, i) => t('body.pointAt', { date: fmtDay(shown[i]!.date + 'T12:00:00'), raw: fmtNum(shown[i]!.value, def.decimals), trend: fmtNum(shown[i]!.trend, def.decimals), unit: def.unit })}
      />
    );
  };
  const periodChips = (
    <Row wrap gap={6}>
      {PERIODS.map((p) => (
        <Chip key={p.key} label={t(`period.${p.key}`)} selected={p.key === period} onPress={() => setPeriod(p.key)} />
      ))}
    </Row>
  );

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ gap: 2 }}>
          <T v="label">{metricLabel(kind)}</T>
          {last ? (
            <Row gap={6} style={{ alignItems: 'baseline' }}>
              <Text style={{ color: C.text, fontSize: compact ? 24 : 32, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{fmtNum(last.trend, def.decimals)}</Text>
              <T v="dim">{def.unit}</T>
            </Row>
          ) : (
            <T v="dim">{t('body.noValue')}</T>
          )}
          {last ? <T v="small">{t('body.trendHint', { raw: fmtNum(last.value, def.decimals), date: fmtDay(last.date + 'T12:00:00') })}</T> : null}
        </View>
        <Row gap={S.xs}>
          {series.length >= 2 ? <ZoomButton onPress={() => setZoom(true)} /> : null}
          <IconButton name="plus" label={t('body.add')} onPress={onAdd} bg={C.accentSoft} color={C.accent} />
        </Row>
      </Row>
      {rateNote && rate ? (
        <T v="small" color={C.text}>
          {t('body.rate', { rate: `${rate.perWeek > 0 ? '+' : ''}${fmtNum(rate.perWeek, 2)}`, pct: `${rate.pctPerWeek > 0 ? '+' : ''}${fmtNum(rate.pctPerWeek, 2)}` })}
          {phase && phase !== 'maintain' ? ` ${t('body.rateTarget', { lo: fmtNum(RATE_RANGE[phase][0], 2), hi: fmtNum(RATE_RANGE[phase][1], 2), dir: phase === 'bulk' ? '+' : '−' })}` : ''}
        </T>
      ) : null}
      {series.length >= 2 ? (
        <>
          {chart(period, compact ? 130 : 180) ?? <T v="small">{t('body.periodEmpty')}</T>}
          {periodChips}
        </>
      ) : null}
      <ZoomModal visible={zoom} onClose={() => setZoom(false)} title={metricLabel(kind)}>
        {chart(period, 340) ?? <T v="small">{t('body.periodEmpty')}</T>}
        {periodChips}
        <T v="small">{t('body.zoomHow')}</T>
      </ZoomModal>
    </Card>
  );
}

/** V-taper: shoulders over waist, measured against your own goal (not a health norm). */
function VTaperCard({ onMeasure }: { onMeasure: (kind: string) => void }) {
  const { d } = useGym();
  const router = useRouter();
  const [zoom, setZoom] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const series = useMemo(() => vtaperSeries(metricTrend(d, 'shoulders'), metricTrend(d, 'waist')), [d.version]);
  const goal = d.goals.map((g) => g.params as GoalSpec).find((g) => g.kind === 'vtaper') as Extract<GoalSpec, { kind: 'vtaper' }> | undefined;
  const last = series[series.length - 1];
  const first = series[0];
  const chart = (h: number) =>
    series.length >= 2 ? (
      <LineChart
        height={h}
        series={[
          { points: series.map((p) => ({ x: Date.parse(p.date + 'T12:00:00'), y: p.ratio })), color: C.accent, dots: true },
          ...(goal ? [{ points: [series[0]!, series[series.length - 1]!].map((p) => ({ x: Date.parse(p.date + 'T12:00:00'), y: goal.target })), color: C.good, dashed: true, strokeWidth: 1.5 }] : []),
        ]}
        yFmt={(v) => fmtNum(v, 2)}
        xFmt={(x) => fmtShortDate(new Date(x))}
        detail={(_, i) => t('body.vtaperAt', { date: fmtDay(series[i]!.date + 'T12:00:00'), v: fmtNum(series[i]!.ratio, 2) })}
      />
    ) : null;
  const progress = goal && last && first && goal.target > first.ratio ? Math.max(0, Math.min(1, (last.ratio - first.ratio) / (goal.target - first.ratio))) : null;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ gap: 2, flex: 1 }}>
          <T v="label">{t('body.vtaper')}</T>
          {last ? (
            <Text style={{ color: C.text, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{fmtNum(last.ratio, 2)}</Text>
          ) : (
            <T v="dim">{t('body.vtaperNone')}</T>
          )}
          {goal ? (
            <T v="small" color={C.text}>
              {t('body.vtaperGoal', { v: fmtNum(goal.target, 2) })}
              {progress != null ? ` · ${t('body.vtaperWay', { pct: Math.round(progress * 100) })}` : ''}
            </T>
          ) : null}
        </View>
        {series.length >= 2 ? <ZoomButton onPress={() => setZoom(true)} /> : null}
      </Row>
      {chart(130)}
      <T v="small">{t('body.vtaperSub')}</T>
      <Row wrap>
        <Button title={t('body.addShoulders')} variant="secondary" onPress={() => onMeasure('shoulders')} />
        {!goal ? <Button title={t('body.vtaperSetGoal')} variant="ghost" onPress={() => router.push('/goals')} /> : null}
      </Row>
      <ZoomModal visible={zoom} onClose={() => setZoom(false)} title={t('body.vtaper')}>
        {chart(340)}
        <T v="small">{t('body.vtaperSub')}</T>
      </ZoomModal>
    </Card>
  );
}

function MetricSheet({ kind, onClose }: { kind: string | null; onClose: () => void }) {
  const { d, gym } = useGym();
  const [value, setValue] = useState('');
  const [date, setDate] = useState(localDate());
  const [quality, setQuality] = useState<number | null>(null);
  const def = kind ? metricDef(kind) : null;
  const recent: MetricRow[] = kind ? [...(d.metrics.get(kind) ?? [])].reverse().slice(0, 6) : [];

  const save = () => {
    if (!kind || !def) return;
    const v = parseNum(value);
    if (v == null || v < def.min || v > def.max) {
      toast(t('body.invalid', { min: def.min, max: def.max }));
      return;
    }
    gym.addMetric(kind, date, v);
    if (kind === 'sleep_hours' && quality != null) gym.addMetric('sleep_quality', date, quality);
    toast(t('body.saved'));
    setValue('');
    setQuality(null);
    onClose();
  };

  return (
    <Sheet visible={!!kind} onClose={onClose} title={kind ? metricLabel(kind) : ''} footer={<Button title={t('ui.save')} onPress={save} big />}>
      {def ? (
        <>
          <Field label={`${metricLabel(def.kind)}${def.unit ? ` (${def.unit})` : ''}`} value={value} onChangeText={setValue} keyboardType="decimal-pad" autoFocus placeholder={recent[0] ? fmtNum(Number(recent[0].value), def.decimals) : ''} />
          {kind === 'sleep_hours' ? (
            <>
              <T v="label">{t('body.sleepQuality')}</T>
              <Row wrap>
                {[1, 2, 3, 4, 5].map((q) => (
                  <Chip key={q} label={String(q)} selected={quality === q} onPress={() => setQuality(quality === q ? null : q)} />
                ))}
              </Row>
            </>
          ) : null}
          <DayPicker label={t('body.date')} value={date} onChange={setDate} maxDate={localDate()} />
          {kind === 'neck' ? <T v="small">{t('body.neckHow')}</T> : null}
          {kind === 'waist' ? <T v="small">{t('body.waistHow')}</T> : null}
          {kind === 'shoulders' ? <T v="small">{t('body.shouldersHow')}</T> : null}
          {recent.length ? <T v="label">{t('body.recent')}</T> : null}
          {recent.map((m) => (
            <Row key={m.id} style={{ justifyContent: 'space-between' }}>
              <T>
                {fmtDay(m.local_date + 'T12:00:00')} · {fmtNum(Number(m.value), def.decimals)} {def.unit}
                {m.source !== 'app' ? <Text style={{ color: C.faint }}> · {t('body.imported')}</Text> : null}
              </T>
              <IconButton
                name="trash"
                label={t('ui.delete')}
                onPress={() => {
                  gym.deleteMetric(m.id, 'metric');
                  toast(t('body.deleted'), { label: t('ui.undo'), onPress: () => gym.undo() });
                }}
              />
            </Row>
          ))}
        </>
      ) : null}
    </Sheet>
  );
}
