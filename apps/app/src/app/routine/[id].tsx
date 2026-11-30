import type { Target } from '@gym/core';
import { fmtNum, plural, type RoutineExerciseRow } from '@gym/data';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { NumberStepper } from '@/components/SetEditor';
import { Badge, Button, Card, Chip, Confirm, Field, IconButton, Row, Screen, Sheet, Stepper, T } from '@/components/ui';
import { compactTargets } from '@/lib/fmt';
import { useGym } from '@/lib/gym';
import { C, S, SUPERSET_LABEL } from '@/lib/theme';

function NoteField({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  return <Field label="Hinweis (erscheint im Training)" value={text} onChangeText={setText} onBlur={() => text !== value && onSave(text)} multiline placeholder="z. B. Sitz 3, Supersatz mit …" />;
}

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const routine = d.routines.find((r) => r.id === id);
  const items = d.routineItems.get(id ?? '') ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState(routine?.name ?? '');
  const [target, setTarget] = useState<{ re: RoutineExerciseRow; index: number; t: Target } | null>(null);
  const [removeRe, setRemoveRe] = useState<RoutineExerciseRow | null>(null);
  const [delOpen, setDelOpen] = useState(false);

  if (!routine || !id) {
    return (
      <Screen edges={[]}>
        <T v="dim">Routine nicht gefunden.</T>
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: routine.name }} />
      <Card style={{ gap: S.md }}>
        <Field label="Name" value={name} onChangeText={setName} onBlur={() => name.trim() && name !== routine.name && gym.updateRoutine(id, { name: name.trim() })} />
        <Row>
          <Chip label="Aktiv" selected={!routine.archived} onPress={() => gym.updateRoutine(id, { archived: false })} />
          <Chip label="Archiviert" selected={routine.archived} onPress={() => gym.updateRoutine(id, { archived: true })} />
        </Row>
        <T v="small">Welche Übungen drin sind, entscheidest du. Die App passt nach jedem Training nur Gewichte und Wiederholungen an.</T>
      </Card>

      {items.map((re, idx) => {
        const ex = d.exerciseById.get(re.exercise_id);
        if (!ex) return null;
        const expanded = open === re.id;
        const weighted = ex.tracking_type === 'weight_reps';
        return (
          <Card key={re.id} style={{ gap: S.sm }}>
            <Row style={{ alignItems: 'flex-start' }}>
              <Pressable style={{ flex: 1, gap: 2 }} onPress={() => setOpen(expanded ? null : re.id)}>
                <Row gap={6}>
                  {re.superset_group != null ? <Badge label={`Supersatz ${SUPERSET_LABEL[re.superset_group % SUPERSET_LABEL.length]}`} tone="blue" /> : null}
                  {!re.is_core ? <Badge label="optional" tone="warn" /> : null}
                </Row>
                <T v="h3">{ex.name}</T>
                <T v="small">
                  {[plural(re.targets.length, 'Satz', 'Sätze'), re.rep_min != null && re.rep_max != null ? `${re.rep_min}–${re.rep_max} Wdh.` : null, `Pause ${re.rest_seconds} s`, re.dropset ? 'Dropsatz-Regel' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </T>
                <T>{weighted ? compactTargets(re.targets, ex.unit) : ''}</T>
                {re.notes && !expanded ? (
                  <T v="small" numberOfLines={2}>
                    {re.notes}
                  </T>
                ) : null}
              </Pressable>
              <IconButton name="up" label="Nach oben" onPress={() => gym.moveRoutineExercise(re.id, -1)} color={idx === 0 ? C.surface3 : C.dim} />
              <IconButton name="down" label="Nach unten" onPress={() => gym.moveRoutineExercise(re.id, 1)} color={idx === items.length - 1 ? C.surface3 : C.dim} />
            </Row>
            {re.targets_reason ? <T v="small">Letzte Anpassung: {re.targets_reason}</T> : null}

            {expanded ? (
              <View style={{ gap: S.md, marginTop: S.xs }}>
                <Stepper label="Sätze" value={String(re.targets.length)} onMinus={() => gym.setRoutineExerciseSets(re.id, re.targets.length - 1)} onPlus={() => gym.setRoutineExerciseSets(re.id, re.targets.length + 1)} />
                {weighted ? (
                  <>
                    <Row gap={S.sm}>
                      <View style={{ flex: 1 }}>
                        <Stepper label="Wdh. von" value={String(re.rep_min ?? 8)} onMinus={() => gym.updateRoutineExercise(re.id, { rep_min: Math.max(1, (re.rep_min ?? 8) - 1) })} onPlus={() => gym.updateRoutineExercise(re.id, { rep_min: Math.min((re.rep_max ?? 12) - 1, (re.rep_min ?? 8) + 1) })} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Stepper label="bis" value={String(re.rep_max ?? 12)} onMinus={() => gym.updateRoutineExercise(re.id, { rep_max: Math.max((re.rep_min ?? 8) + 1, (re.rep_max ?? 12) - 1) })} onPlus={() => gym.updateRoutineExercise(re.id, { rep_max: Math.min(50, (re.rep_max ?? 12) + 1) })} />
                      </View>
                    </Row>
                    <T v="label">Ziele pro Satz (tippen zum Ändern)</T>
                    <Row wrap>
                      {re.targets.map((t, i) => (
                        <Chip key={i} label={`${i + 1}: ${t.load == null ? '–' : fmtNum(t.load)} × ${t.reps ?? '–'}`} onPress={() => setTarget({ re, index: i, t })} />
                      ))}
                    </Row>
                  </>
                ) : null}
                <Stepper label="Pause" value={`${re.rest_seconds} s`} onMinus={() => gym.updateRoutineExercise(re.id, { rest_seconds: Math.max(0, re.rest_seconds - 15) })} onPlus={() => gym.updateRoutineExercise(re.id, { rest_seconds: Math.min(600, re.rest_seconds + 15) })} />
                <T v="label">Supersatz</T>
                <Row wrap>
                  <Chip label="Keiner" selected={re.superset_group == null} onPress={() => gym.updateRoutineExercise(re.id, { superset_group: null })} />
                  {[0, 1, 2].map((g) => (
                    <Chip key={g} label={SUPERSET_LABEL[g]!} selected={re.superset_group === g} onPress={() => gym.updateRoutineExercise(re.id, { superset_group: g })} />
                  ))}
                </Row>
                <T v="label">Teil der Kurzversion</T>
                <Row>
                  <Chip label="Kernübung" selected={re.is_core} onPress={() => gym.updateRoutineExercise(re.id, { is_core: true })} />
                  <Chip label="Optional" selected={!re.is_core} onPress={() => gym.updateRoutineExercise(re.id, { is_core: false })} />
                </Row>
                {weighted ? (
                  <>
                    <T v="label">Dropsatz-Regel</T>
                    <Row>
                      <Chip label="Aus" selected={!re.dropset} onPress={() => gym.updateRoutineExercise(re.id, { dropset: null })} />
                      <Chip label="An" selected={!!re.dropset} onPress={() => gym.updateRoutineExercise(re.id, { dropset: re.dropset ?? { triggerReps: re.rep_max ?? 12, dropPct: 20 } })} />
                    </Row>
                    {re.dropset ? (
                      <Row gap={S.sm}>
                        <View style={{ flex: 1 }}>
                          <Stepper label="Ab Wdh." value={String(re.dropset.triggerReps)} onMinus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, triggerReps: Math.max(1, re.dropset!.triggerReps - 1) } })} onPlus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, triggerReps: re.dropset!.triggerReps + 1 } })} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Stepper label="Minus %" value={`${re.dropset.dropPct ?? 20} %`} onMinus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, dropPct: Math.max(5, (re.dropset!.dropPct ?? 20) - 5) } })} onPlus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, dropPct: Math.min(50, (re.dropset!.dropPct ?? 20) + 5) } })} />
                        </View>
                      </Row>
                    ) : null}
                  </>
                ) : null}
                <NoteField value={re.notes ?? ''} onSave={(notes) => gym.updateRoutineExercise(re.id, { notes: notes.trim() || null })} />
                <Row>
                  <Button title="Übung ansehen" variant="ghost" onPress={() => router.push(`/exercise/${ex.id}`)} />
                  <Button title="Entfernen" variant="danger" icon="trash" onPress={() => setRemoveRe(re)} />
                </Row>
              </View>
            ) : (
              <Button title="Bearbeiten" variant="ghost" onPress={() => setOpen(re.id)} />
            )}
          </Card>
        );
      })}

      <Button title="Übung hinzufügen" icon="plus" variant="secondary" onPress={() => router.push(`/exercises?pick=routine&target=${id}`)} />
      <Button title="Routine löschen" variant="danger" icon="trash" onPress={() => setDelOpen(true)} style={{ marginTop: S.lg }} />

      <Sheet
        visible={!!target}
        onClose={() => setTarget(null)}
        title={target ? `Ziel Satz ${target.index + 1}` : ''}
        footer={
          <Button
            title="Übernehmen"
            onPress={() => {
              if (target) gym.setRoutineTarget(target.re.id, target.index, target.t);
              setTarget(null);
            }}
          />
        }
      >
        {target ? (
          <>
            <NumberStepper label="Gewicht" suffix={d.exerciseById.get(target.re.exercise_id)?.unit} value={target.t.load} step={Number(d.exerciseById.get(target.re.exercise_id)?.increment) || 2.5} onChange={(load) => setTarget({ ...target, t: { ...target.t, load } })} />
            <NumberStepper label="Wiederholungen" value={target.t.reps} step={1} decimals={0} onChange={(reps) => setTarget({ ...target, t: { ...target.t, reps: reps == null ? null : Math.round(reps) } })} />
            <T v="small">Normalerweise rechnet die App das selbst. Hier kannst du eingreifen.</T>
          </>
        ) : null}
      </Sheet>
      <Confirm
        visible={!!removeRe}
        onClose={() => setRemoveRe(null)}
        title="Übung entfernen?"
        text="Der Verlauf der Übung bleibt erhalten."
        confirm="Entfernen"
        danger
        onConfirm={() => removeRe && gym.removeRoutineExercise(removeRe.id)}
      />
      <Confirm
        visible={delOpen}
        onClose={() => setDelOpen(false)}
        title="Routine löschen?"
        text="Vergangene Trainings bleiben im Verlauf."
        confirm="Löschen"
        danger
        onConfirm={() => {
          gym.deleteRoutine(id);
          router.back();
        }}
      />
    </Screen>
  );
}
