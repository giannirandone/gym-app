import { MUSCLE_KEYS, muscleName, vtaperSeries, type GoalSpec, type Phase } from '@gym/core';
import { fmtNum, latestMetric, metricDef, metricTrend, parseNum } from '@gym/data';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Card, Chip, ChoiceRow, Field, IconButton, Progress, Row, Screen, Section, Sheet, Stepper, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { metricLabel, useGoalEvals } from '@/lib/insights';
import { C, S } from '@/lib/theme';

const FOCUSABLE = MUSCLE_KEYS.filter((m) => !['cardio', 'full_body', 'other', 'neck'].includes(m));
const BODY_KINDS = ['weight', 'waist', 'body_fat', 'arm', 'chest', 'shoulders', 'thigh'];

export default function Goals() {
  const { d, gym } = useGym();
  const goals = useGoalEvals();
  const [adding, setAdding] = useState(false);

  const toggleFocus = (m: string) => {
    const cur = d.prefs.focusMuscles?.length ? d.prefs.focusMuscles : d.focus;
    gym.updatePrefs({ focusMuscles: cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m] });
  };

  return (
    <Screen edges={[]}>
      <Section title={t('goals.phase')}>
        <Card>
          <ChoiceRow
            options={(['bulk', 'cut', 'maintain'] as Phase[]).map((p) => ({ value: p, label: t(`phase.${p}`) }))}
            value={d.prefs.phase ?? null}
            onChange={(p) => gym.updatePrefs({ phase: p as Phase })}
          />
          <T v="small">{d.prefs.phase ? t(`phase.${d.prefs.phase}Hint`) : t('goals.phaseHint')}</T>
        </Card>
      </Section>

      <Section title={t('goals.focus')}>
        <Card>
          <T v="small">{t('goals.focusHint')}</T>
          <Row wrap>
            {FOCUSABLE.map((m) => (
              <Chip key={m} label={muscleName(m)} selected={d.focus.includes(m)} onPress={() => toggleFocus(m)} />
            ))}
          </Row>
        </Card>
      </Section>

      <Section title={t('goals.own')}>
        {goals.map(({ goal, title, ev }) => (
          <Card key={goal.id}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="h3">{title}</T>
                <T v="small">{t('goals.current', { current: ev.current, target: ev.target })}</T>
              </View>
              <IconButton
                name="trash"
                label={t('ui.delete')}
                onPress={() => {
                  gym.deleteGoal(goal.id, 'goal');
                  toast(t('goals.deleted'), { label: t('ui.undo'), onPress: () => gym.undo() });
                }}
              />
            </Row>
            <Progress value={ev.progress} color={ev.achieved ? C.good : C.accent} />
            {ev.achieved ? (
              <T v="small" color={C.good}>
                {t('goals.reachedBadge')}
              </T>
            ) : null}
          </Card>
        ))}
        <Button title={t('goals.add')} icon="plus" variant="secondary" onPress={() => setAdding(true)} />
      </Section>

      <AddGoal visible={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

function AddGoal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { d, gym } = useGym();
  const [kind, setKind] = useState<GoalSpec['kind']>('lift');
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [load, setLoad] = useState('');
  const [reps, setReps] = useState('10');
  const [metric, setMetric] = useState('weight');
  const [value, setValue] = useState('');
  const [perWeek, setPerWeek] = useState(d.weeklyGoal);
  const [weeks, setWeeks] = useState(8);
  const [muscle, setMuscle] = useState(d.focus[0] ?? 'shoulders');
  const [sets, setSets] = useState(10);
  const [ratio, setRatio] = useState('');
  const [title, setTitle] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vNow = useMemo(() => vtaperSeries(metricTrend(d, 'shoulders'), metricTrend(d, 'waist')).pop()?.ratio ?? null, [d.version]);

  const exercises = useMemo(
    () => d.exercises.filter((e) => e.tracking_type === 'weight_reps').sort((a, b) => (d.performances.get(b.id)?.[0]?.date ?? '').localeCompare(d.performances.get(a.id)?.[0]?.date ?? '')),
    [d.exercises, d.performances],
  );
  const ex = exerciseId ? d.exerciseById.get(exerciseId) : undefined;

  const save = () => {
    let spec: GoalSpec | null = null;
    if (kind === 'lift' && ex) {
      const l = parseNum(load);
      const r = parseNum(reps);
      if (l != null && r != null) spec = { kind: 'lift', exerciseId: ex.id, load: l, unit: ex.unit, reps: Math.round(r) };
    } else if (kind === 'body') {
      const v = parseNum(value);
      const cur = latestMetric(d, metric);
      if (v != null) spec = { kind: 'body', metric, target: v, unit: metricDef(metric).unit, direction: cur && Number(cur.value) < v ? 'up' : 'down', start: cur ? Number(cur.value) : null };
    } else if (kind === 'habit') spec = { kind: 'habit', perWeek, weeks };
    else if (kind === 'volume') spec = { kind: 'volume', muscle, sets };
    else if (kind === 'vtaper') {
      const v = parseNum(ratio);
      if (v != null && v > 1 && v < 2.5) spec = { kind: 'vtaper', target: v, start: vNow };
    }
    if (!spec) {
      toast(t('goals.incomplete'));
      return;
    }
    gym.addGoal(spec, title.trim() || null);
    toast(t('goals.added'));
    setTitle('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('goals.add')} footer={<Button title={t('ui.save')} onPress={save} big />}>
      <ChoiceRow
        options={(['lift', 'body', 'vtaper', 'habit', 'volume'] as const).map((k) => ({ value: k, label: t(`goals.kind_${k}`) }))}
        value={kind}
        onChange={(k) => setKind(k as GoalSpec['kind'])}
      />
      {kind === 'lift' ? (
        <>
          <T v="label">{t('goals.exercise')}</T>
          <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
            <Row wrap>
              {exercises.slice(0, 30).map((e) => (
                <Chip key={e.id} label={e.name} selected={e.id === exerciseId} onPress={() => setExerciseId(e.id)} />
              ))}
            </Row>
          </ScrollView>
          <Row>
            <Field label={`${t('goals.load')} (${ex?.unit ?? 'kg'})`} value={load} onChangeText={setLoad} keyboardType="decimal-pad" style={{ flex: 1 }} />
            <Field label={t('goals.reps')} value={reps} onChangeText={setReps} keyboardType="number-pad" style={{ flex: 1 }} />
          </Row>
        </>
      ) : null}
      {kind === 'body' ? (
        <>
          <Row wrap>
            {BODY_KINDS.map((k) => (
              <Chip key={k} label={metricLabel(k)} selected={metric === k} onPress={() => setMetric(k)} />
            ))}
          </Row>
          <Field label={`${t('goals.target')} (${metricDef(metric).unit})`} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={latestMetric(d, metric) ? fmtNum(Number(latestMetric(d, metric)!.value), 1) : ''} />
        </>
      ) : null}
      {kind === 'vtaper' ? (
        <>
          <Field label={t('goals.vtaperTarget')} value={ratio} onChangeText={setRatio} keyboardType="decimal-pad" placeholder={vNow != null ? fmtNum(Math.round((vNow + 0.05) * 100) / 100, 2) : '1,5'} />
          <T v="small">{vNow != null ? t('goals.vtaperNow', { v: fmtNum(vNow, 2) }) : t('goals.vtaperMeasure')}</T>
          <T v="small">{t('goals.vtaperHint')}</T>
        </>
      ) : null}
      {kind === 'habit' ? (
        <View style={{ gap: S.md }}>
          <Stepper label={t('goals.perWeek')} value={String(perWeek)} onMinus={() => setPerWeek((v) => Math.max(1, v - 1))} onPlus={() => setPerWeek((v) => Math.min(7, v + 1))} />
          <Stepper label={t('goals.weeks')} value={String(weeks)} onMinus={() => setWeeks((v) => Math.max(2, v - 1))} onPlus={() => setWeeks((v) => Math.min(52, v + 1))} />
        </View>
      ) : null}
      {kind === 'volume' ? (
        <>
          <Row wrap>
            {FOCUSABLE.map((m) => (
              <Chip key={m} label={muscleName(m)} selected={muscle === m} onPress={() => setMuscle(m)} />
            ))}
          </Row>
          <Stepper label={t('goals.setsPerWeek')} value={String(sets)} onMinus={() => setSets((v) => Math.max(2, v - 1))} onPlus={() => setSets((v) => Math.min(30, v + 1))} hint={t('goals.volumeHint')} />
        </>
      ) : null}
      <Field label={t('goals.title')} value={title} onChangeText={setTitle} placeholder={t('ui.optional')} />
    </Sheet>
  );
}
