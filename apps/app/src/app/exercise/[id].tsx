import { computeBests, exerciseTrend, fromKg, MUSCLE_KEYS, muscleName, roundToGrid, toKg, type Unit } from '@gym/core';
import { e1rmSeries, fmtDate, fmtNum, fmtRelativeDay, fmtShortDate, localDate } from '@gym/data';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LineChart, PERIODS, type PeriodKey } from '@/components/charts';
import { DayPicker } from '@/components/DayPicker';
import { Button, Card, Chip, Empty, Field, Row, Screen, Section, Sheet, Stepper, T, toast } from '@/components/ui';
import { compactTargets } from '@/lib/fmt';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C, S } from '@/lib/theme';

const INCREMENTS = [0.5, 1, 1.25, 2.5, 5, 10];

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const ex = d.exerciseById.get(id ?? '');
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [pauseUntil, setPauseUntil] = useState<string | null>(null);
  const [notes, setNotes] = useState(ex?.notes ?? '');
  const [showMuscles, setShowMuscles] = useState(false);
  const [period, setPeriod] = useState<PeriodKey>('6m');

  if (!ex) {
    return (
      <Screen edges={[]}>
        <T v="dim">{t('exercise.notFound')}</T>
      </Screen>
    );
  }
  const perfs = d.performances.get(ex.id) ?? [];
  const from = Date.now() - PERIODS.find((p) => p.key === period)!.days * 86400000;
  const series = e1rmSeries(d, ex.id).filter((p) => Date.parse(p.date) >= from);
  const trend = exerciseTrend(ex.id, perfs, d.nowIso);
  const bests = computeBests(perfs);
  const pause = d.pauses.get(ex.id);
  const weighted = ex.tracking_type === 'weight_reps';

  const changeUnit = (unit: Unit) => {
    if (unit === ex.unit) return;
    // keep the routine targets meaningful: convert them to the new unit
    for (const re of gym.store.all('routine_exercises').filter((r) => r.exercise_id === ex.id)) {
      const targets = re.targets.map((x) => ({ ...x, load: x.load == null ? null : roundToGrid(fromKg(toKg(x.load, ex.unit), unit), Number(ex.increment) || 2.5) }));
      gym.updateRoutineExercise(re.id, { targets, targets_reason: t('exercise.unitChanged', { unit }) });
    }
    gym.updateExercise(ex.id, { unit });
    toast(t('exercise.unitToast', { unit }));
  };

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: ex.name }} />
      <T v="dim">
        {[ex.primary_muscle ? muscleName(ex.primary_muscle) : null, ...ex.secondary_muscles.map((m) => muscleName(m))].filter(Boolean).join(' · ')}
      </T>

      {pause ? (
        <Card tone="warn">
          <T v="h3">{pause.until_date ? t('exercise.pausedUntil', { date: fmtShortDate(pause.until_date + 'T12:00:00') }) : t('exercise.paused')}</T>
          {pause.reason ? <T v="dim">{pause.reason}</T> : null}
          <Button title={t('exercise.endPause')} variant="secondary" onPress={() => gym.endPause(pause.id)} />
        </Card>
      ) : null}

      {weighted && perfs.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">{t('exercise.e1rm')}</T>
            <T v="h3">{trend.last != null ? `${fmtNum(trend.last, 1)} kg` : '–'}</T>
          </Row>
          {series.length >= 2 ? (
            <LineChart
              series={[{ points: series.map((p) => ({ x: Date.parse(p.date), y: p.value })), color: C.accent, dots: series.length < 40 }]}
              yFmt={(v) => fmtNum(v, 0)}
              xFmt={(x) => fmtShortDate(new Date(x))}
            />
          ) : (
            <T v="small">{t('exercise.fewPoints')}</T>
          )}
          <Row wrap gap={6}>
            {PERIODS.map((p) => (
              <Chip key={p.key} label={t(`period.${p.key}`)} selected={p.key === period} onPress={() => setPeriod(p.key)} />
            ))}
          </Row>
          <Row wrap gap={S.lg}>
            <View>
              <T v="small">{t('exercise.trend')}</T>
              <T v="h3" color={trend.pctPer4Weeks == null ? C.faint : trend.pctPer4Weeks >= 0 ? C.good : C.bad}>
                {trend.pctPer4Weeks == null ? '–' : `${trend.pctPer4Weeks > 0 ? '+' : ''}${fmtNum(trend.pctPer4Weeks, 1)} %`}
              </T>
            </View>
            <View>
              <T v="small">{t('exercise.best1rm')}</T>
              <T v="h3">{bests.maxE1rm == null ? '–' : `${fmtNum(bests.maxE1rm, 1)} kg`}</T>
            </View>
            <View>
              <T v="small">{t('exercise.maxLoad')}</T>
              <T v="h3">{bests.maxLoadKg == null ? '–' : `${fmtNum(fromKg(bests.maxLoadKg, ex.unit), 1)} ${ex.unit}`}</T>
            </View>
            <View>
              <T v="small">{t('exercise.sessions')}</T>
              <T v="h3">{perfs.length}</T>
            </View>
          </Row>
          <T v="small">{t('exercise.e1rmHow')}</T>
        </Card>
      ) : null}

      <Section title={t('exercise.history')}>
        <Card style={{ gap: S.sm }}>
          {perfs.length ? null : <Empty text={t('exercise.noSets')} />}
          {perfs.slice(0, 20).map((p) => (
            <Row key={p.sessionId} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <T v="small" style={{ width: 92 }}>
                {fmtDate(p.date)}
              </T>
              <T style={{ flex: 1, textAlign: 'right' }}>
                {weighted
                  ? compactTargets(
                      p.sets.filter((s) => s.kind !== 'warmup').map((s) => ({ load: s.load, reps: s.reps })),
                      p.sets[0]?.unit ?? ex.unit,
                    )
                  : p.sets.map((s) => (s.durationS != null ? `${Math.round(s.durationS / 60)} min` : `${s.reps ?? '–'} ${t('ui.reps')}`)).join(' · ')}
              </T>
            </Row>
          ))}
          {perfs.length ? <T v="small">{t('exercise.last', { when: fmtRelativeDay(perfs[0]!.date) })}</T> : null}
        </Card>
      </Section>

      <Section title={t('exercise.settings')}>
        <Card style={{ gap: S.md }}>
          {weighted ? (
            <>
              <T v="label">{t('exNew.unit')}</T>
              <Row>
                <Chip label="kg" selected={ex.unit === 'kg'} onPress={() => changeUnit('kg')} />
                <Chip label="lb" selected={ex.unit === 'lb'} onPress={() => changeUnit('lb')} />
              </Row>
              <T v="label">{t('exercise.step')}</T>
              <Row wrap>
                {INCREMENTS.map((inc) => (
                  <Chip key={inc} label={fmtNum(inc)} selected={Number(ex.increment) === inc} onPress={() => gym.updateExercise(ex.id, { increment: inc })} />
                ))}
              </Row>
              <Stepper
                label={t('exercise.ownStep')}
                value={`${fmtNum(Number(ex.increment))} ${ex.unit}`}
                onMinus={() => gym.updateExercise(ex.id, { increment: Math.max(0.25, Math.round((Number(ex.increment) - 0.25) * 100) / 100) })}
                onPlus={() => gym.updateExercise(ex.id, { increment: Math.round((Number(ex.increment) + 0.25) * 100) / 100 })}
              />
              <T v="small">{t('exercise.stepHint')}</T>
            </>
          ) : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">{t('exNew.muscle')}</T>
            <Button title={showMuscles ? t('ui.done') : t('ui.edit')} variant="ghost" onPress={() => setShowMuscles(!showMuscles)} />
          </Row>
          {showMuscles ? (
            <Row wrap>
              {MUSCLE_KEYS.map((k) => (
                <Chip key={k} label={muscleName(k)} selected={ex.primary_muscle === k} onPress={() => gym.updateExercise(ex.id, { primary_muscle: k })} />
              ))}
            </Row>
          ) : (
            <T>{ex.primary_muscle ? muscleName(ex.primary_muscle) : '–'}</T>
          )}
          {Object.keys(ex.settings ?? {}).length ? (
            <T v="dim">
              {t('exercise.machineSettings')}: {Object.entries(ex.settings).map(([k, v]) => `${k} ${v}`).join(', ')}
            </T>
          ) : null}
          <Field label={t('exercise.note')} value={notes} onChangeText={setNotes} multiline placeholder={t('exercise.notePh')} />
          {notes !== (ex.notes ?? '') ? <Button title={t('exercise.saveNote')} variant="secondary" onPress={() => gym.updateExercise(ex.id, { notes: notes.trim() || null })} /> : null}
          {!pause ? <Button title={t('exercise.pause')} variant="secondary" icon="pause" onPress={() => setPauseOpen(true)} /> : null}
        </Card>
      </Section>

      <Sheet
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title={t('exercise.pause')}
        footer={
          <Button
            title={t('exercise.pauseDo')}
            onPress={() => {
              gym.pauseExercise(ex.id, { reason: pauseReason.trim() || null, untilDate: pauseUntil });
              setPauseOpen(false);
              toast(t('exercise.pausedToast'));
            }}
          />
        }
      >
        <T v="dim">{t('exercise.pauseExplain')}</T>
        <Field label={t('exercise.pauseReason')} value={pauseReason} onChangeText={setPauseReason} placeholder={t('exercise.pauseReasonPh')} />
        <Row>
          <Chip label={t('exercise.untilFurther')} selected={pauseUntil == null} onPress={() => setPauseUntil(null)} />
          <Chip label={t('exercise.untilDate')} selected={pauseUntil != null} onPress={() => setPauseUntil(localDate(new Date(Date.now() + 14 * 86400000)))} />
        </Row>
        {pauseUntil ? <DayPicker label={t('absence.until')} value={pauseUntil} onChange={setPauseUntil} minDate={localDate()} /> : null}
      </Sheet>
    </Screen>
  );
}
