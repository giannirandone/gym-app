import { sessionVolumeKg } from '@gym/core';
import { fmtClock, fmtDayLong, fmtMinutes, fmtNum, fmtTime, fmtVolume, type ExerciseRow, type SetLogRow } from '@gym/data';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { SetEditor } from '@/components/SetEditor';
import { Badge, Button, Card, Confirm, Row, Screen, Section, T } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { C, R, S } from '@/lib/theme';

const PAIN = { none: 'kein Schmerz', mild: 'leichter Schmerz', clear: 'deutlicher Schmerz' } as const;
const FORM = { clean: 'Technik sauber', ok: 'Technik ok', poor: 'Technik unsauber' } as const;

function setLine(s: SetLogRow, ex: ExerciseRow): string {
  if (ex.tracking_type === 'weight_reps') return `${s.load_value == null ? '–' : fmtNum(s.load_value)} ${s.load_unit} × ${s.reps ?? '–'}`;
  if (ex.tracking_type === 'reps_only') return `${s.reps ?? '–'} Wdh.`;
  if (ex.tracking_type === 'duration') return `${s.duration_s ?? '–'} s`;
  return `${s.duration_s == null ? '–' : fmtClock(s.duration_s)} min${s.distance_m ? ` · ${fmtNum(s.distance_m / 1000)} km` : ''}`;
}

export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const [edit, setEdit] = useState<{ set: SetLogRow; ex: ExerciseRow } | null>(null);
  const [add, setAdd] = useState<{ seId: string; ex: ExerciseRow } | null>(null);
  const [del, setDel] = useState(false);
  const session = d.sessions.find((s) => s.id === id);

  if (!session) {
    return (
      <Screen edges={[]}>
        <T v="dim">Training nicht gefunden.</T>
      </Screen>
    );
  }
  const ses = d.sessionExercises.get(session.id) ?? [];
  const rec = d.recordById.get(session.id);
  const dur = session.ended_at ? (Date.parse(session.ended_at) - Date.parse(session.started_at)) / 60000 : null;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: session.title }} />
      <View style={{ gap: 4 }}>
        <T v="h2">{fmtDayLong(session.started_at)}</T>
        <T v="dim">
          {fmtTime(session.started_at)} Uhr · {fmtMinutes(dur)} · {fmtVolume(sessionVolumeKg(rec?.performances ?? []))}
          {session.source === 'hevy' ? ' · aus Hevy' : ''}
        </T>
        {session.rating ? (
          <Row gap={2}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Icon key={n} name={n <= session.rating! ? 'starFilled' : 'star'} size={18} color={n <= session.rating! ? C.warn : C.faint} />
            ))}
          </Row>
        ) : null}
        {session.notes ? <T v="dim">„{session.notes}“</T> : null}
      </View>

      {ses.map((se) => {
        const ex = d.exerciseById.get(se.exercise_id);
        if (!ex) return null;
        const sets = d.setsBySe.get(se.id) ?? [];
        let n = 0;
        return (
          <Card key={se.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Pressable onPress={() => router.push(`/exercise/${ex.id}`)} style={{ flex: 1 }}>
                <T v="h3">{ex.name}</T>
              </Pressable>
              {se.status === 'skipped' ? <Badge label="übersprungen" tone="warn" /> : se.status === 'partial' ? <Badge label="teilweise" tone="blue" /> : se.status === 'added' ? <Badge label="zusätzlich" tone="good" /> : null}
            </Row>
            {se.skip_reason ? <T v="small">Grund: {se.skip_reason}</T> : null}
            {se.feedback ? (
              <T v="small">
                {[se.feedback.pain ? PAIN[se.feedback.pain] : null, se.feedback.form ? FORM[se.feedback.form] : null].filter(Boolean).join(' · ')}
              </T>
            ) : null}
            {se.notes ? <T v="small">Notiz: {se.notes}</T> : null}
            <View style={{ gap: 4 }}>
              {sets.map((s) => {
                const w = s.kind === 'normal' || s.kind === 'failure';
                if (w) n++;
                return (
                  <Pressable key={s.id} onPress={() => setEdit({ set: s, ex })} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 40, paddingHorizontal: S.sm, borderRadius: R.sm, backgroundColor: C.surface2 }, pressed && { opacity: 0.7 }]}>
                    <Text style={{ width: 22, color: C.faint, fontWeight: '700' }}>{s.kind === 'warmup' ? 'W' : s.kind === 'drop' ? 'D' : n}</Text>
                    <Text style={{ flex: 1, color: C.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{setLine(s, ex)}</Text>
                    {s.rir != null ? <T v="small">RIR {s.rir}</T> : null}
                    {s.is_pr ? <Icon name="trophy" size={16} color={C.warn} /> : null}
                    <Icon name="edit" size={16} color={C.faint} />
                  </Pressable>
                );
              })}
            </View>
            <Button title="Satz nachtragen" icon="plus" variant="ghost" onPress={() => setAdd({ seId: se.id, ex })} />
          </Card>
        );
      })}

      {session.summary?.recommendations.length ? (
        <Section title="EMPFEHLUNGEN DAMALS">
          {session.summary.recommendations.map((r) => (
            <Card key={r.id}>
              <T v="h3">{r.title}</T>
              <T v="dim">{r.why}</T>
            </Card>
          ))}
        </Section>
      ) : null}

      <Button title="Training löschen" variant="danger" icon="trash" onPress={() => setDel(true)} style={{ marginTop: S.lg }} />

      {edit ? (
        <SetEditor
          visible
          onClose={() => setEdit(null)}
          title="Satz bearbeiten"
          tracking={edit.ex.tracking_type}
          unit={edit.set.load_unit}
          increment={Number(edit.ex.increment) || 2.5}
          reference={null}
          initial={{ kind: edit.set.kind, load: edit.set.load_value, reps: edit.set.reps, rir: edit.set.rir, durationS: edit.set.duration_s, distanceM: edit.set.distance_m }}
          onDelete={() => {
            gym.deleteSet(edit.set.id);
            setEdit(null);
          }}
          onSave={(v) => {
            gym.updateSet(edit.set.id, { kind: v.kind, load_value: v.load, reps: v.reps, rir: v.rir, duration_s: v.durationS, distance_m: v.distanceM });
            setEdit(null);
          }}
        />
      ) : null}
      {add ? (
        <SetEditor
          visible
          onClose={() => setAdd(null)}
          title="Satz nachtragen"
          tracking={add.ex.tracking_type}
          unit={add.ex.unit}
          increment={Number(add.ex.increment) || 2.5}
          reference={null}
          initial={{ kind: 'normal', load: null, reps: null, rir: null, durationS: null, distanceM: null }}
          onSave={(v) => {
            gym.logSet(add.seId, { kind: v.kind, load: v.load, unit: add.ex.unit, reps: v.reps, rir: v.rir, durationS: v.durationS, distanceM: v.distanceM });
            setAdd(null);
          }}
        />
      ) : null}
      <Confirm
        visible={del}
        onClose={() => setDel(false)}
        title="Training löschen?"
        text="Das Training verschwindet aus Verlauf und Statistik. Die Ziele deiner Routine bleiben, wie sie sind."
        confirm="Löschen"
        danger
        onConfirm={() => {
          gym.deleteSession(session.id);
          router.back();
        }}
      />
    </Screen>
  );
}
