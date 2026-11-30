import { sessionVolumeKg } from '@gym/core';
import { fmtClock, fmtDayLong, fmtMinutes, fmtTime, fmtVolume, routinePace, timingOf, type SessionExerciseRow, type SetLogRow } from '@gym/data';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { ExerciseBlock } from '@/components/session/ExerciseBlock';
import { Button, Card, Chip, Confirm, Field, Row, Screen, Section, Sheet, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C, S } from '@/lib/theme';

/** A finished session: every value can be corrected in place, every change can be undone. */
export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const [del, setDel] = useState(false);
  const [setMenu, setSetMenu] = useState<SetLogRow | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const session = d.sessions.find((s) => s.id === id);

  const undoToast = useCallback((text: string) => toast(text, { label: t('ui.undo'), onPress: () => gym.undo() }), [gym]);
  const onLog = useCallback(
    (se: SessionExerciseRow, input: { kind?: SetLogRow['kind']; load: number | null; reps: number | null }) => {
      const ex = d.exerciseById.get(se.exercise_id);
      gym.logSet(se.id, { kind: input.kind, load: input.load, reps: input.reps, unit: ex?.unit ?? 'kg' });
    },
    [d.exerciseById, gym],
  );
  const onUpdate = useCallback(
    (set: SetLogRow, changes: Partial<Pick<SetLogRow, 'load_value' | 'reps'>>) => {
      gym.updateSet(set.id, changes, 'edit');
      undoToast(t('detail.changed'));
    },
    [gym, undoToast],
  );
  const onUnlog = useCallback(
    (set: SetLogRow) => {
      gym.deleteSet(set.id, 'delete');
      undoToast(t('session.setRemoved'));
    },
    [gym, undoToast],
  );

  if (!session) {
    return (
      <Screen edges={[]}>
        <T v="dim">{t('session.notFound')}</T>
      </Screen>
    );
  }
  const ses = d.sessionExercises.get(session.id) ?? [];
  const rec = d.recordById.get(session.id);
  const dur = session.ended_at ? (Date.parse(session.ended_at) - Date.parse(session.started_at)) / 60000 : null;
  const timing = timingOf(d, session.id, session.ended_at ?? d.nowIso);
  const hasTimes = (timing?.gapsS.length ?? 0) > 1;
  const pace = routinePace(d, session.routine_id, session.id);
  const rank = session.summary?.ranking;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: session.title }} />
      <View style={{ gap: 4 }}>
        <T v="h2">{fmtDayLong(session.started_at)}</T>
        <T v="dim">
          {fmtTime(session.started_at)} · {fmtMinutes(dur)} · {fmtVolume(sessionVolumeKg(rec?.performances ?? []))}
          {session.source === 'hevy' ? ` · ${t('detail.fromHevy')}` : ''}
        </T>
        {rank ? <T v="small">{t('analysis.lastRank', { rank: rank.volumeRank, of: rank.of })}</T> : null}
        <Row gap={2}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              hitSlop={4}
              accessibilityLabel={t('summary.rate', { n })}
              onPress={() => {
                gym.updateSession(session.id, { rating: session.rating === n ? null : n }, 'rating');
                undoToast(t('detail.rated'));
              }}
            >
              <Icon name={n <= (session.rating ?? 0) ? 'starFilled' : 'star'} size={24} color={n <= (session.rating ?? 0) ? C.warn : C.faint} />
            </Pressable>
          ))}
        </Row>
        <Pressable onPress={() => setNotes(session.notes ?? '')}>
          <T v="dim">{session.notes ? `„${session.notes}“` : t('detail.addNote')}</T>
        </Pressable>
      </View>

      {hasTimes && timing ? (
        <Card>
          <T v="label">{t('timing.title')}</T>
          <T>{t('detail.timing', { cycle: timing.cycleS ? fmtClock(timing.cycleS) : '–', avg: pace.avgMin != null ? fmtMinutes(pace.avgMin) : '–' })}</T>
          {timing.exercises
            .filter((e) => e.sets)
            .map((e) => (
              <Row key={e.id} style={{ justifyContent: 'space-between' }}>
                <T v="small" style={{ flex: 1 }} numberOfLines={1}>
                  {e.name}
                </T>
                <T v="small">
                  {e.minutes ?? '–'} min{e.avgRestS != null ? ` · ${t('timing.between', { time: fmtClock(e.avgRestS) })}` : ''}
                </T>
              </Row>
            ))}
        </Card>
      ) : null}

      {ses.map((se, i) => {
        const ex = d.exerciseById.get(se.exercise_id);
        if (!ex) return null;
        return (
          <View key={se.id} style={{ gap: S.md }}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: C.border }} /> : null}
            <ExerciseBlock
              se={se}
              ex={ex}
              sets={d.setsBySe.get(se.id) ?? []}
              lastPerf={(d.performances.get(se.exercise_id) ?? []).find((p) => p.date < new Date(session.started_at).toISOString())}
              superset={null}
              carry={[]}
              routineNote={null}
              onLog={onLog}
              onUpdate={onUpdate}
              onUnlog={onUnlog}
              onSetMenu={(_, set) => setSetMenu(set)}
              onMenu={() => router.push(`/exercise/${ex.id}`)}
              onResolveCarry={() => undefined}
            />
          </View>
        );
      })}

      {session.summary?.recommendations.length ? (
        <Section title={t('detail.recsThen')}>
          {session.summary.recommendations.map((r) => (
            <Card key={r.id}>
              <T v="h3">{r.title}</T>
              <T v="dim">{r.why}</T>
            </Card>
          ))}
        </Section>
      ) : null}

      <Button title={t('detail.delete')} variant="danger" icon="trash" onPress={() => setDel(true)} style={{ marginTop: S.lg }} />

      <Sheet visible={!!setMenu} onClose={() => setSetMenu(null)} title={t('session.setTitle')}>
        {setMenu ? (
          <>
            <Row wrap>
              {(['warmup', 'normal', 'drop', 'failure'] as const).map((k) => (
                <Chip key={k} label={t(`setKind.${k}`)} selected={setMenu.kind === k} onPress={() => (gym.updateSet(setMenu.id, { kind: k }, 'edit'), setSetMenu({ ...setMenu, kind: k }))} />
              ))}
            </Row>
            <T v="label">{t('session.rir')}</T>
            <Row wrap>
              {[0, 1, 2, 3, 4].map((r) => (
                <Chip key={r} label={r === 4 ? '4+' : String(r)} selected={setMenu.rir === r} onPress={() => (gym.updateSet(setMenu.id, { rir: setMenu.rir === r ? null : r }, 'edit'), setSetMenu({ ...setMenu, rir: setMenu.rir === r ? null : r }))} />
              ))}
            </Row>
            <Button title={t('session.deleteSet')} variant="danger" icon="trash" onPress={() => (onUnlog(setMenu), setSetMenu(null))} />
          </>
        ) : null}
      </Sheet>

      <Sheet
        visible={notes != null}
        onClose={() => setNotes(null)}
        title={t('detail.note')}
        footer={
          <Button
            title={t('ui.save')}
            onPress={() => {
              gym.updateSession(session.id, { notes: notes?.trim() || null }, 'note');
              setNotes(null);
            }}
          />
        }
      >
        <Field value={notes ?? ''} onChangeText={setNotes} multiline autoFocus />
      </Sheet>

      <Confirm
        visible={del}
        onClose={() => setDel(false)}
        title={t('detail.deleteTitle')}
        text={t('detail.deleteText')}
        confirm={t('ui.delete')}
        danger
        onConfirm={() => {
          gym.deleteSession(session.id, 'session');
          router.back();
          setTimeout(() => undoToast(t('detail.deleted')), 300);
        }}
      />
    </Screen>
  );
}
