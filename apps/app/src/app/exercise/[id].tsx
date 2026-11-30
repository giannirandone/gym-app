import { computeBests, fromKg, MUSCLE_DE, roundToGrid, toKg, type Unit } from '@gym/core';
import { e1rmSeries, fmtDate, fmtNum, fmtRelativeDay, fmtShortDate, localDate } from '@gym/data';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LineChart } from '@/components/charts';
import { DayPicker } from '@/components/DayPicker';
import { NumberStepper } from '@/components/SetEditor';
import { Button, Card, Chip, Empty, Field, Row, Screen, Section, Sheet, T, toast } from '@/components/ui';
import { compactTargets } from '@/lib/fmt';
import { useGym } from '@/lib/gym';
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

  if (!ex) {
    return (
      <Screen edges={[]}>
        <T v="dim">Übung nicht gefunden.</T>
      </Screen>
    );
  }
  const perfs = d.performances.get(ex.id) ?? [];
  const series = e1rmSeries(d, ex.id);
  const bests = computeBests(perfs);
  const pause = d.pauses.get(ex.id);
  const weighted = ex.tracking_type === 'weight_reps';

  const changeUnit = (unit: Unit) => {
    if (unit === ex.unit) return;
    // keep the routine targets meaningful: convert them to the new unit
    for (const re of gym.store.all('routine_exercises').filter((r) => r.exercise_id === ex.id)) {
      const targets = re.targets.map((t) => ({ ...t, load: t.load == null ? null : roundToGrid(fromKg(toKg(t.load, ex.unit), unit), Number(ex.increment) || 2.5) }));
      gym.updateRoutineExercise(re.id, { targets, targets_reason: `Einheit auf ${unit} umgestellt.` });
    }
    gym.updateExercise(ex.id, { unit });
    toast(`Einheit: ${unit}. Ziele umgerechnet.`);
  };

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: ex.name }} />
      <T v="dim">
        {[ex.primary_muscle ? MUSCLE_DE[ex.primary_muscle] ?? ex.primary_muscle : null, ...ex.secondary_muscles.map((m) => MUSCLE_DE[m] ?? m)].filter(Boolean).join(' · ')}
      </T>

      {pause ? (
        <Card tone="warn">
          <T v="h3">Pausiert{pause.until_date ? ` bis ${fmtShortDate(pause.until_date + 'T12:00:00')}` : ''}</T>
          {pause.reason ? <T v="dim">{pause.reason}</T> : null}
          <Button title="Pause beenden" variant="secondary" onPress={() => gym.endPause(pause.id)} />
        </Card>
      ) : null}

      {weighted && series.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">GESCHÄTZTES 1RM</T>
            <T v="h3">{fmtNum(series[series.length - 1]!.value, 1)} kg</T>
          </Row>
          <LineChart
            series={[{ points: series.map((p) => ({ x: Date.parse(p.date), y: p.value })), color: C.accent, dots: series.length < 40 }]}
            yFmt={(v) => fmtNum(v, 0)}
            xFmt={(x) => fmtShortDate(new Date(x))}
          />
          <Row wrap gap={S.lg}>
            <View>
              <T v="small">Bestes 1RM</T>
              <T v="h3">{bests.maxE1rm == null ? '–' : `${fmtNum(bests.maxE1rm, 1)} kg`}</T>
            </View>
            <View>
              <T v="small">Höchstes Gewicht</T>
              <T v="h3">{bests.maxLoadKg == null ? '–' : `${fmtNum(fromKg(bests.maxLoadKg, ex.unit), 1)} ${ex.unit}`}</T>
            </View>
            <View>
              <T v="small">Trainings</T>
              <T v="h3">{perfs.length}</T>
            </View>
          </Row>
        </Card>
      ) : null}

      <Section title="VERLAUF">
        <Card style={{ gap: S.sm }}>
          {perfs.length ? null : <Empty text="Noch keine Sätze." />}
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
                  : p.sets.map((s) => (s.durationS != null ? `${Math.round(s.durationS / 60)} min` : `${s.reps ?? '–'} Wdh.`)).join(' · ')}
              </T>
            </Row>
          ))}
          {perfs.length ? <T v="small">Zuletzt {fmtRelativeDay(perfs[0]!.date)}.</T> : null}
        </Card>
      </Section>

      <Section title="EINSTELLUNGEN">
        <Card style={{ gap: S.md }}>
          {weighted ? (
            <>
              <T v="label">Einheit</T>
              <Row>
                <Chip label="kg" selected={ex.unit === 'kg'} onPress={() => changeUnit('kg')} />
                <Chip label="lb" selected={ex.unit === 'lb'} onPress={() => changeUnit('lb')} />
              </Row>
              <T v="label">Gewichtsstufe der Maschine</T>
              <Row wrap>
                {INCREMENTS.map((inc) => (
                  <Chip key={inc} label={fmtNum(inc)} selected={Number(ex.increment) === inc} onPress={() => gym.updateExercise(ex.id, { increment: inc })} />
                ))}
              </Row>
              <NumberStepper label="Eigene Stufe" suffix={ex.unit} value={Number(ex.increment)} step={0.25} min={0.25} onChange={(v) => v != null && v > 0 && gym.updateExercise(ex.id, { increment: v })} />
              <T v="small">Die Progression rundet Ziele immer auf diese Stufe.</T>
            </>
          ) : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">Hauptmuskel</T>
            <Button title={showMuscles ? 'Fertig' : 'Ändern'} variant="ghost" onPress={() => setShowMuscles(!showMuscles)} />
          </Row>
          {showMuscles ? (
            <Row wrap>
              {Object.entries(MUSCLE_DE).map(([k, label]) => (
                <Chip key={k} label={label} selected={ex.primary_muscle === k} onPress={() => gym.updateExercise(ex.id, { primary_muscle: k })} />
              ))}
            </Row>
          ) : (
            <T>{ex.primary_muscle ? (MUSCLE_DE[ex.primary_muscle] ?? ex.primary_muscle) : '–'}</T>
          )}
          {Object.keys(ex.settings ?? {}).length ? (
            <T v="dim">
              Geräte-Einstellung: {Object.entries(ex.settings).map(([k, v]) => `${k} ${v}`).join(', ')}
            </T>
          ) : null}
          <Field label="Notiz zur Übung" value={notes} onChangeText={setNotes} multiline placeholder="z. B. Sitzhöhe, Griff" />
          {notes !== (ex.notes ?? '') ? <Button title="Notiz speichern" variant="secondary" onPress={() => gym.updateExercise(ex.id, { notes: notes.trim() || null })} /> : null}
          {!pause ? <Button title="Übung pausieren" variant="secondary" icon="pause" onPress={() => setPauseOpen(true)} /> : null}
        </Card>
      </Section>

      <Sheet
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title="Übung pausieren"
        footer={
          <Button
            title="Pausieren"
            onPress={() => {
              gym.pauseExercise(ex.id, { reason: pauseReason.trim() || null, untilDate: pauseUntil });
              setPauseOpen(false);
              toast('Pausiert. Im Training wird sie automatisch ausgelassen.');
            }}
          />
        }
      >
        <T v="dim">Pausierte Übungen werden im Training als übersprungen angelegt. Du kannst sie dort trotzdem machen.</T>
        <Field label="Grund (optional)" value={pauseReason} onChangeText={setPauseReason} placeholder="z. B. Schulter zwickt" />
        <Row>
          <Chip label="Bis auf Weiteres" selected={pauseUntil == null} onPress={() => setPauseUntil(null)} />
          <Chip label="Bis Datum" selected={pauseUntil != null} onPress={() => setPauseUntil(localDate(new Date(Date.now() + 14 * 86400000)))} />
        </Row>
        {pauseUntil ? <DayPicker label="Bis einschließlich" value={pauseUntil} onChange={setPauseUntil} minDate={localDate()} /> : null}
      </Sheet>
    </Screen>
  );
}
