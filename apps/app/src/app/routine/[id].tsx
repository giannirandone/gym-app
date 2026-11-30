import type { Target } from '@gym/core';
import { fmtNum, type RoutineExerciseRow } from '@gym/data';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Badge, Button, Card, Chip, Confirm, Field, IconButton, NumberStepper, Row, Screen, Sheet, Stepper, T, toast } from '@/components/ui';
import { compactTargets } from '@/lib/fmt';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C, S, SUPERSET_LABEL } from '@/lib/theme';

function NoteField({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  return <Field label={t('routine.hint')} value={text} onChangeText={setText} onBlur={() => text !== value && onSave(text)} multiline placeholder={t('routine.hintPh')} />;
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
        <T v="dim">{t('routine.notFound')}</T>
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: routine.name }} />
      <Card style={{ gap: S.md }}>
        <Field label={t('routines.name')} value={name} onChangeText={setName} onBlur={() => name.trim() && name !== routine.name && gym.updateRoutine(id, { name: name.trim() })} />
        <Row>
          <Chip label={t('routine.active')} selected={!routine.archived} onPress={() => gym.updateRoutine(id, { archived: false })} />
          <Chip label={t('routine.archived')} selected={routine.archived} onPress={() => gym.updateRoutine(id, { archived: true })} />
        </Row>
        <T v="small">{t('routine.rule')}</T>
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
                  {re.superset_group != null ? <Badge label={t('session.superset', { label: SUPERSET_LABEL[re.superset_group % SUPERSET_LABEL.length] })} tone="blue" /> : null}
                  {!re.is_core ? <Badge label={t('routine.optional')} tone="warn" /> : null}
                </Row>
                <T v="h3">{ex.name}</T>
                <T v="small">
                  {[t('session.setsPlanned', { count: re.targets.length }), re.rep_min != null && re.rep_max != null ? t('session.repRange', { range: `${re.rep_min}–${re.rep_max}` }) : null, t('session.rest', { time: `${re.rest_seconds} s` }), re.dropset ? t('routine.dropRule') : null]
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
              <IconButton name="up" label={t('routine.up')} onPress={() => gym.moveRoutineExercise(re.id, -1)} color={idx === 0 ? C.surface3 : C.dim} />
              <IconButton name="down" label={t('routine.down')} onPress={() => gym.moveRoutineExercise(re.id, 1)} color={idx === items.length - 1 ? C.surface3 : C.dim} />
            </Row>
            {re.targets_reason ? <T v="small">{t('routine.lastChange', { reason: re.targets_reason })}</T> : null}

            {expanded ? (
              <View style={{ gap: S.md, marginTop: S.xs }}>
                <Stepper label={t('routine.sets')} value={String(re.targets.length)} onMinus={() => gym.setRoutineExerciseSets(re.id, re.targets.length - 1)} onPlus={() => gym.setRoutineExerciseSets(re.id, re.targets.length + 1)} />
                {weighted ? (
                  <>
                    <Row gap={S.sm}>
                      <View style={{ flex: 1 }}>
                        <Stepper label={t('routine.repsFrom')} value={String(re.rep_min ?? 8)} onMinus={() => gym.updateRoutineExercise(re.id, { rep_min: Math.max(1, (re.rep_min ?? 8) - 1) })} onPlus={() => gym.updateRoutineExercise(re.id, { rep_min: Math.min((re.rep_max ?? 12) - 1, (re.rep_min ?? 8) + 1) })} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Stepper label={t('routine.repsTo')} value={String(re.rep_max ?? 12)} onMinus={() => gym.updateRoutineExercise(re.id, { rep_max: Math.max((re.rep_min ?? 8) + 1, (re.rep_max ?? 12) - 1) })} onPlus={() => gym.updateRoutineExercise(re.id, { rep_max: Math.min(50, (re.rep_max ?? 12) + 1) })} />
                      </View>
                    </Row>
                    <T v="label">{t('routine.targets')}</T>
                    <Row wrap>
                      {re.targets.map((x, i) => (
                        <Chip key={i} label={`${i + 1}: ${x.load == null ? '–' : fmtNum(x.load)} × ${x.reps ?? '–'}`} onPress={() => setTarget({ re, index: i, t: x })} />
                      ))}
                    </Row>
                  </>
                ) : null}
                <Stepper label={t('routine.rest')} value={`${re.rest_seconds} s`} onMinus={() => gym.updateRoutineExercise(re.id, { rest_seconds: Math.max(0, re.rest_seconds - 15) })} onPlus={() => gym.updateRoutineExercise(re.id, { rest_seconds: Math.min(600, re.rest_seconds + 15) })} />
                <T v="label">{t('routine.superset')}</T>
                <Row wrap>
                  <Chip label={t('routine.none')} selected={re.superset_group == null} onPress={() => gym.updateRoutineExercise(re.id, { superset_group: null })} />
                  {[0, 1, 2].map((g) => (
                    <Chip key={g} label={SUPERSET_LABEL[g]!} selected={re.superset_group === g} onPress={() => gym.updateRoutineExercise(re.id, { superset_group: g })} />
                  ))}
                </Row>
                <T v="label">{t('routine.short')}</T>
                <Row>
                  <Chip label={t('routine.core')} selected={re.is_core} onPress={() => gym.updateRoutineExercise(re.id, { is_core: true })} />
                  <Chip label={t('routine.optional')} selected={!re.is_core} onPress={() => gym.updateRoutineExercise(re.id, { is_core: false })} />
                </Row>
                {weighted ? (
                  <>
                    <T v="label">{t('routine.dropRule')}</T>
                    <Row>
                      <Chip label={t('settings.off')} selected={!re.dropset} onPress={() => gym.updateRoutineExercise(re.id, { dropset: null })} />
                      <Chip label={t('routine.dropAlways')} selected={!!re.dropset && re.dropset.triggerReps <= 1} onPress={() => gym.updateRoutineExercise(re.id, { dropset: { triggerReps: 1, dropPct: re.dropset?.dropPct ?? 20 } })} />
                      <Chip label={t('routine.dropFromReps')} selected={!!re.dropset && re.dropset.triggerReps > 1} onPress={() => gym.updateRoutineExercise(re.id, { dropset: { triggerReps: re.rep_max ?? 12, dropPct: re.dropset?.dropPct ?? 20 } })} />
                    </Row>
                    {re.dropset ? (
                      <Row gap={S.sm}>
                        <View style={{ flex: 1 }}>
                          <Stepper label={t('routine.dropFrom')} value={re.dropset.triggerReps <= 1 ? t('routine.always') : String(re.dropset.triggerReps)} onMinus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, triggerReps: Math.max(1, re.dropset!.triggerReps - 1) } })} onPlus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, triggerReps: re.dropset!.triggerReps + 1 } })} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Stepper label={t('routine.dropPct')} value={`${re.dropset.dropPct ?? 20} %`} onMinus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, dropPct: Math.max(5, (re.dropset!.dropPct ?? 20) - 5) } })} onPlus={() => gym.updateRoutineExercise(re.id, { dropset: { ...re.dropset!, dropPct: Math.min(50, (re.dropset!.dropPct ?? 20) + 5) } })} />
                        </View>
                      </Row>
                    ) : null}
                  </>
                ) : null}
                <NoteField value={re.notes ?? ''} onSave={(notes) => gym.updateRoutineExercise(re.id, { notes: notes.trim() || null })} />
                <Row>
                  <Button title={t('routine.view')} variant="ghost" onPress={() => router.push(`/exercise/${ex.id}`)} />
                  <Button title={t('session.remove')} variant="danger" icon="trash" onPress={() => setRemoveRe(re)} />
                </Row>
              </View>
            ) : (
              <Button title={t('ui.edit')} variant="ghost" onPress={() => setOpen(re.id)} />
            )}
          </Card>
        );
      })}

      <Button title={t('session.addExercise')} icon="plus" variant="secondary" onPress={() => router.push(`/exercises?pick=routine&target=${id}`)} />
      <Button title={t('routine.delete')} variant="danger" icon="trash" onPress={() => setDelOpen(true)} style={{ marginTop: S.lg }} />

      <Sheet
        visible={!!target}
        onClose={() => setTarget(null)}
        title={target ? t('routine.targetTitle', { n: target.index + 1 }) : ''}
        footer={
          <Button
            title={t('routine.apply')}
            onPress={() => {
              if (target) gym.setRoutineTarget(target.re.id, target.index, target.t);
              setTarget(null);
            }}
          />
        }
      >
        {target ? (
          <>
            <NumberStepper label={t('goals.load')} suffix={d.exerciseById.get(target.re.exercise_id)?.unit} value={target.t.load} step={Number(d.exerciseById.get(target.re.exercise_id)?.increment) || 2.5} onChange={(load) => setTarget({ ...target, t: { ...target.t, load } })} />
            <NumberStepper label={t('goals.reps')} value={target.t.reps} step={1} decimals={0} onChange={(reps) => setTarget({ ...target, t: { ...target.t, reps: reps == null ? null : Math.round(reps) } })} />
            <T v="small">{t('routine.manualHint')}</T>
          </>
        ) : null}
      </Sheet>
      <Confirm
        visible={!!removeRe}
        onClose={() => setRemoveRe(null)}
        title={t('routine.removeTitle')}
        text={t('routine.removeText')}
        confirm={t('session.remove')}
        danger
        onConfirm={() => {
          if (!removeRe) return;
          gym.removeRoutineExercise(removeRe.id, 'remove');
          toast(t('session.removed'), { label: t('ui.undo'), onPress: () => gym.undo() });
        }}
      />
      <Confirm
        visible={delOpen}
        onClose={() => setDelOpen(false)}
        title={t('routine.deleteTitle')}
        text={t('routine.deleteText')}
        confirm={t('ui.delete')}
        danger
        onConfirm={() => {
          gym.deleteRoutine(id);
          router.back();
        }}
      />
    </Screen>
  );
}
