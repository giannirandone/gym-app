import { fmtClock, plural, SKIP_REASONS, type SessionExerciseRow, type SetLogRow } from '@gym/data';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExerciseCard } from '@/components/ExerciseCard';
import { RestTimer, type RestState } from '@/components/RestTimer';
import { Button, Card, Chip, Confirm, Field, IconButton, ListRow, Row, Sheet, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { goHome } from '@/lib/nav';
import { success } from '@/lib/haptics';
import { C, MAX_WIDTH, S, SUPERSET_LABEL } from '@/lib/theme';

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <Text style={{ color: C.dim, fontSize: 14, fontVariant: ['tabular-nums'] }}>{fmtClock((now - Date.parse(since)) / 1000)}</Text>;
}

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const session = d.sessions.find((s) => s.id === id);
  const ses = useMemo(() => d.sessionExercises.get(id ?? '') ?? [], [d, id]);
  const [rest, setRest] = useState<RestState | null>(null);
  const [menuFor, setMenuFor] = useState<SessionExerciseRow | null>(null);
  const [skipFor, setSkipFor] = useState<SessionExerciseRow | null>(null);
  const [skipText, setSkipText] = useState('');
  const [note, setNote] = useState<{ se: SessionExerciseRow; kind: 'carry' | 'today'; text: string } | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    activateKeepAwakeAsync('session').catch(() => undefined);
    return () => {
      void deactivateKeepAwake('session');
    };
  }, []);

  useEffect(() => {
    if (session?.status === 'done') router.replace(`/summary/${session.id}`);
  }, [session?.status, session?.id, router]);

  const labels = useMemo(() => {
    const m = new Map<string, string>();
    const groups = new Map<number, SessionExerciseRow[]>();
    for (const se of ses) {
      if (se.superset_group == null) continue;
      const g = groups.get(se.superset_group) ?? [];
      g.push(se);
      groups.set(se.superset_group, g);
    }
    let letter = 0;
    for (const [, list] of groups) {
      if (list.length < 2) continue;
      const L = SUPERSET_LABEL[letter++ % SUPERSET_LABEL.length];
      list.forEach((se, i) => m.set(se.id, `${L}${i + 1}`));
    }
    return m;
  }, [ses]);

  const onLogged = useCallback(
    (se: SessionExerciseRow, set: SetLogRow) => {
      if (set.kind === 'warmup') return;
      if (se.superset_group != null) {
        const members = ses.filter((x) => x.superset_group === se.superset_group && x.status !== 'skipped');
        if (members.length > 1 && members[members.length - 1]!.id !== se.id) return; // partner first, rest after the pair
      }
      const secs = se.plan?.restSeconds ?? 90;
      if (secs > 0) setRest({ endAt: Date.now() + secs * 1000, total: secs, label: d.exerciseById.get(se.exercise_id)?.name ?? '' });
    },
    [ses, d.exerciseById],
  );

  if (!session || !id) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: S.lg, gap: S.md }}>
        <T v="h2">Training nicht gefunden</T>
        <Button title="Zur Übersicht" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const allSets = ses.flatMap((se) => d.setsBySe.get(se.id) ?? []);
  const doneEx = ses.filter((se) => (d.setsBySe.get(se.id) ?? []).length > 0).length;
  const workSets = allSets.filter((s) => s.kind === 'normal' || s.kind === 'failure').length;

  const finish = () => {
    gym.finishSession(id);
    success();
    router.replace(`/summary/${id}`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.sm, paddingVertical: S.sm }}>
        <IconButton name="left" label="Zurück" onPress={() => (router.canGoBack() ? router.back() : goHome(router))} color={C.text} />
        <View style={{ flex: 1 }}>
          <T v="h3" numberOfLines={1}>
            {session.title}
          </T>
          <Row gap={6}>
            <Elapsed since={session.started_at} />
            <T v="small">· {plural(workSets, 'Satz', 'Sätze')}</T>
          </Row>
        </View>
        <Button title="Beenden" onPress={() => setFinishOpen(true)} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: S.md }}>
          {session.checkin?.illness && session.checkin.illness !== 'none' ? (
            <Card tone="blue" style={{ padding: S.md }}>
              <T v="small" color={C.text}>
                {session.checkin.illness === 'severe' ? 'Nach Krankheit: ein Satz weniger, Gewichte vorsichtig.' : 'Leicht angeschlagen: Gewichte etwas reduziert.'}
              </T>
            </Card>
          ) : null}
          {ses.length === 0 ? <T v="dim">Noch keine Übungen. Füge unten die erste hinzu.</T> : null}
          {ses.map((se) => {
            const ex = d.exerciseById.get(se.exercise_id);
            if (!ex) return null;
            return (
              <ExerciseCard
                key={se.id}
                se={se}
                ex={ex}
                sets={d.setsBySe.get(se.id) ?? []}
                label={labels.get(se.id) ?? null}
                lastNote={d.lastNote.get(se.exercise_id)}
                carry={d.carryNotes.get(se.exercise_id) ?? []}
                lastPerf={d.performances.get(se.exercise_id)?.[0]}
                routineNote={se.plan?.routineExerciseId ? gym.store.get('routine_exercises', se.plan.routineExerciseId)?.notes : null}
                onLogged={onLogged}
                onMenu={() => setMenuFor(se)}
              />
            );
          })}
          <Button title="Übung hinzufügen" icon="plus" variant="secondary" onPress={() => router.push(`/exercises?pick=session&target=${id}`)} />
        </View>
      </ScrollView>

      <RestTimer rest={rest} onChange={setRest} />

      {/* exercise menu */}
      <Sheet visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor ? (d.exerciseById.get(menuFor.exercise_id)?.name ?? '') : ''}>
        {menuFor && !(d.setsBySe.get(menuFor.id) ?? []).length ? (
          <ListRow
            icon="skip"
            title="Überspringen"
            subtitle="Mit Grund, damit die Auswertung ihn kennt"
            onPress={() => {
              setSkipFor(menuFor);
              setMenuFor(null);
            }}
          />
        ) : null}
        <ListRow
          icon="note"
          title="Notiz fürs nächste Mal"
          subtitle="Erscheint beim nächsten Training ganz oben"
          onPress={() => {
            if (menuFor) setNote({ se: menuFor, kind: 'carry', text: '' });
            setMenuFor(null);
          }}
        />
        <ListRow
          icon="edit"
          title="Notiz zu heute"
          subtitle={menuFor?.notes ?? undefined}
          onPress={() => {
            if (menuFor) setNote({ se: menuFor, kind: 'today', text: menuFor.notes ?? '' });
            setMenuFor(null);
          }}
        />
        <ListRow
          icon="chart"
          title="Verlauf und Einstellungen"
          onPress={() => {
            if (menuFor) router.push(`/exercise/${menuFor.exercise_id}`);
            setMenuFor(null);
          }}
        />
        {menuFor && (menuFor.status === 'added' || !(d.setsBySe.get(menuFor.id) ?? []).length) ? (
          <ListRow
            icon="trash"
            title="Aus diesem Training entfernen"
            onPress={() => {
              if (menuFor) gym.removeSessionExercise(menuFor.id);
              setMenuFor(null);
            }}
          />
        ) : null}
      </Sheet>

      {/* skip with reason */}
      <Sheet
        visible={!!skipFor}
        onClose={() => setSkipFor(null)}
        title="Warum auslassen?"
        footer={
          <Button
            title="Überspringen"
            onPress={() => {
              if (skipFor) gym.skipExercise(skipFor.id, skipText.trim() || null);
              setSkipFor(null);
              setSkipText('');
            }}
          />
        }
      >
        <Row wrap>
          {SKIP_REASONS.map((r) => (
            <Chip key={r} label={r} selected={skipText === r} onPress={() => setSkipText(skipText === r ? '' : r)} />
          ))}
        </Row>
        <Field label="Oder eigener Grund" value={SKIP_REASONS.includes(skipText as never) ? '' : skipText} onChangeText={setSkipText} placeholder="optional" />
      </Sheet>

      {/* notes */}
      <Sheet
        visible={!!note}
        onClose={() => setNote(null)}
        title={note?.kind === 'carry' ? 'Notiz fürs nächste Mal' : 'Notiz zu heute'}
        footer={
          <Button
            title="Speichern"
            onPress={() => {
              if (!note) return;
              if (note.kind === 'carry') {
                gym.addCarryNote(note.se.exercise_id, note.text, id);
                toast('Notiz gemerkt');
              } else gym.setExerciseNote(note.se.id, note.text);
              setNote(null);
            }}
          />
        }
      >
        <Field value={note?.text ?? ''} onChangeText={(text) => note && setNote({ ...note, text })} multiline placeholder={note?.kind === 'carry' ? 'z. B. Sitz auf Stufe 4, Dropsatz machen' : 'Wie lief es?'} autoFocus />
      </Sheet>

      {/* finish */}
      <Sheet
        visible={finishOpen}
        onClose={() => setFinishOpen(false)}
        title="Training beenden?"
        footer={
          <>
            <Button title="Beenden und auswerten" icon="check" onPress={finish} big disabled={workSets === 0 && allSets.length === 0} />
            <Button title="Weiter trainieren" variant="secondary" onPress={() => setFinishOpen(false)} />
            <Button
              title="Training verwerfen"
              variant="danger"
              onPress={() => {
                setFinishOpen(false);
                setDiscardOpen(true);
              }}
            />
          </>
        }
      >
        <T v="dim">
          {plural(doneEx, 'Übung', 'Übungen')} von {ses.length} mit Sätzen, {plural(allSets.length, 'Satz', 'Sätze')} insgesamt. Nicht begonnene Übungen gelten als übersprungen.
        </T>
      </Sheet>
      <Confirm
        visible={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="Training verwerfen?"
        text={allSets.length ? 'Die Einheit wird als abgebrochen gespeichert und zählt nicht.' : 'Die Einheit wird gelöscht.'}
        confirm="Verwerfen"
        danger
        onConfirm={() => {
          gym.discardSession(id);
          goHome(router);
        }}
      />
    </SafeAreaView>
  );
}
