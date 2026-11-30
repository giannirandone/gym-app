import { suggestDropset, type Performance, type Target } from '@gym/core';
import {
  fmtClock,
  fmtNum,
  fmtShortDate,
  fmtTarget,
  setRecord,
  type CarryNoteRow,
  type ExerciseRow,
  type SessionExerciseRow,
  type SetLogRow,
} from '@gym/data';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useGym } from '@/lib/gym';
import { tap } from '@/lib/haptics';
import { C, R, S } from '@/lib/theme';
import { Icon } from './icons';
import { SetEditor, type SetValues } from './SetEditor';
import { Badge, Button, Card, Chip, IconButton, Row, T } from './ui';

const isWork = (s: { kind: string }) => s.kind === 'normal' || s.kind === 'failure';

function setText(s: { load_value: number | null; reps: number | null; duration_s: number | null; distance_m: number | null; load_unit: string }, ex: ExerciseRow): string {
  switch (ex.tracking_type) {
    case 'weight_reps':
      return `${s.load_value == null ? '–' : fmtNum(s.load_value)} ${s.load_unit} × ${s.reps ?? '–'}`;
    case 'reps_only':
      return `${s.reps ?? '–'} Wdh.`;
    case 'duration':
      return s.duration_s == null ? '–' : `${s.duration_s} s`;
    default:
      return `${s.duration_s == null ? '–' : fmtClock(s.duration_s)} min${s.distance_m ? ` · ${fmtNum(s.distance_m / 1000)} km` : ''}`;
  }
}

function complete(v: SetValues, ex: ExerciseRow): boolean {
  if (ex.tracking_type === 'weight_reps') return v.load != null && v.reps != null;
  if (ex.tracking_type === 'reps_only') return v.reps != null;
  return v.durationS != null;
}

export function ExerciseCard({
  se,
  ex,
  sets,
  label,
  lastNote,
  carry,
  lastPerf,
  routineNote,
  onLogged,
  onMenu,
}: {
  se: SessionExerciseRow;
  ex: ExerciseRow;
  sets: SetLogRow[];
  label: string | null;
  lastNote?: { text: string; date: string };
  carry: CarryNoteRow[];
  lastPerf?: Performance;
  routineNote?: string | null;
  onLogged: (se: SessionExerciseRow, set: SetLogRow, allPlannedDone: boolean) => void;
  onMenu: () => void;
}) {
  const { gym } = useGym();
  const [extra, setExtra] = useState(0);
  const [editor, setEditor] = useState<null | { mode: 'new'; values: SetValues; title: string } | { mode: 'edit'; set: SetLogRow }>(null);
  const [rirFor, setRirFor] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);

  const plan = se.plan;
  const targets: Target[] = plan?.targets ?? [];
  const work = sets.filter(isWork);
  const lastWork = work[work.length - 1];
  const pendingCount = Math.max(0, targets.length - work.length) + extra;
  const inc = Number(ex.increment) || 2.5;
  const lastPerfSet = lastPerf?.sets.find((s) => s.kind === 'normal') ?? lastPerf?.sets[0];

  const defaults = (i: number, kind: SetValues['kind'] = 'normal'): SetValues => {
    const t = targets[work.length + i] ?? targets[targets.length - 1];
    return {
      kind,
      load: t?.load ?? lastWork?.load_value ?? null,
      reps: t?.reps ?? lastWork?.reps ?? plan?.repMin ?? lastPerfSet?.reps ?? null,
      rir: null,
      durationS: lastWork?.duration_s ?? lastPerfSet?.durationS ?? (ex.tracking_type === 'duration' ? 45 : ex.tracking_type === 'weight_reps' || ex.tracking_type === 'reps_only' ? null : 600),
      distanceM: null,
    };
  };

  const log = (v: SetValues) => {
    tap();
    const row = gym.logSet(se.id, { kind: v.kind, load: v.load, unit: ex.unit, reps: v.reps, rir: v.rir, durationS: v.durationS, distanceM: v.distanceM });
    if (!row) return;
    if (extra > 0 && isWork(row) && work.length + 1 > targets.length) setExtra((n) => Math.max(0, n - 1));
    if (isWork(row) && ex.tracking_type === 'weight_reps') setRirFor(row.id);
    const workAfter = work.length + (isWork(row) ? 1 : 0);
    onLogged(se, row, targets.length > 0 && workAfter >= targets.length);
  };

  if (se.status === 'skipped' && sets.length === 0) {
    return (
      <Card style={{ opacity: 0.75 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T v="h3">{ex.name}</T>
            <T v="small">Übersprungen{se.skip_reason ? `: ${se.skip_reason}` : ''}</T>
          </View>
          <Button title="Doch machen" variant="secondary" onPress={() => gym.unskipExercise(se.id)} />
        </Row>
      </Card>
    );
  }

  const repRange = plan?.repMin != null && plan?.repMax != null ? `${plan.repMin}–${plan.repMax} Wdh.` : null;
  const drop =
    plan?.dropset && targets.length > 0 && work.length >= targets.length && !sets.some((s) => s.kind === 'drop') && lastWork
      ? suggestDropset(setRecord(lastWork), plan.dropset, inc)
      : null;
  const showFeedback = work.length > 0 && (work.length >= targets.length || !!se.feedback);
  let workNo = 0;

  return (
    <Card style={{ gap: S.sm }}>
      <Row style={{ alignItems: 'flex-start' }}>
        {label ? <Badge label={label} tone="blue" /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <T v="h3">{ex.name}</T>
          <T v="small">
            {[targets.length ? `${targets.length} Sätze` : null, repRange, plan?.targetRir != null ? `RIR ${plan.targetRir}` : null, plan?.restSeconds ? `Pause ${plan.restSeconds} s` : null]
              .filter(Boolean)
              .join(' · ')}
          </T>
        </View>
        <IconButton name="dots" label="Optionen" onPress={onMenu} />
      </Row>

      {plan?.comeback ? (
        <T v="small" color={C.blue}>
          {plan.reason}
        </T>
      ) : null}
      {(plan?.notes ?? routineNote) ? (
        <Pressable onPress={() => setNoteOpen(!noteOpen)} accessibilityLabel="Hinweis ein- oder ausklappen">
          <Text style={{ color: C.dim, fontSize: 14, lineHeight: 20 }} numberOfLines={noteOpen ? undefined : 2}>
            {plan?.notes ?? routineNote}
          </Text>
        </Pressable>
      ) : null}
      {carry.map((n) => (
        <Row key={n.id} style={{ backgroundColor: C.warnSoft, borderRadius: R.md, padding: S.sm, alignItems: 'flex-start' }}>
          <Icon name="note" size={18} color={C.warn} />
          <T style={{ flex: 1 }}>{n.text}</T>
          <Pressable onPress={() => gym.resolveCarryNote(n.id)} hitSlop={8}>
            <T v="small" color={C.warn}>
              Erledigt
            </T>
          </Pressable>
        </Row>
      ))}
      {lastNote ? (
        <T v="small">
          Notiz vom {fmtShortDate(lastNote.date)}: {lastNote.text}
        </T>
      ) : null}

      <View style={{ gap: 6, marginTop: 2 }}>
        {sets.map((s) => {
          const w = isWork(s);
          if (w) workNo++;
          const idx = s.kind === 'warmup' ? 'W' : s.kind === 'drop' ? 'D' : String(workNo);
          const target = s.target;
          const differs = target && (target.load !== s.load_value || target.reps !== s.reps);
          return (
            <View key={s.id} style={{ gap: 6 }}>
              <Pressable onPress={() => setEditor({ mode: 'edit', set: s })} style={({ pressed }) => [row.base, row.done, pressed && { opacity: 0.7 }]}>
                <View style={[row.idx, { backgroundColor: C.goodSoft }]}>
                  <Text style={[row.idxText, { color: C.good }]}>{idx}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={row.value}>{setText(s, ex)}</Text>
                  {differs ? <Text style={row.target}>Ziel {fmtTarget(target, ex.unit)}</Text> : null}
                </View>
                {s.rir != null ? <Badge label={`RIR ${s.rir}`} tone="blue" /> : null}
                {s.is_pr ? <Icon name="trophy" size={20} color={C.warn} /> : null}
                <View style={[row.check, { backgroundColor: C.good }]}>
                  <Icon name="check" size={20} color="#06281A" strokeWidth={3} />
                </View>
              </Pressable>
              {rirFor === s.id && s.rir == null ? (
                <Row gap={6} style={{ paddingLeft: 38 }}>
                  <T v="small">RIR?</T>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <Chip
                      key={n}
                      label={n === 4 ? '4+' : String(n)}
                      onPress={() => {
                        gym.updateSet(s.id, { rir: n });
                        setRirFor(null);
                      }}
                    />
                  ))}
                </Row>
              ) : null}
            </View>
          );
        })}

        {Array.from({ length: pendingCount }, (_, i) => {
          const v = defaults(i);
          const t = targets[work.length + i];
          const ok = complete(v, ex);
          return (
            <View key={`p${i}`} style={[row.base, row.pending, i === 0 && row.next]}>
              <View style={row.idx}>
                <Text style={row.idxText}>{work.length + i + 1}</Text>
              </View>
              <Pressable style={{ flex: 1 }} onPress={() => setEditor({ mode: 'new', values: v, title: `Satz ${work.length + i + 1}` })}>
                <Text style={[row.value, { color: i === 0 ? C.text : C.dim }]}>
                  {ex.tracking_type === 'weight_reps'
                    ? `${v.load == null ? '?' : fmtNum(v.load)} ${ex.unit} × ${v.reps ?? '?'}`
                    : setText({ load_value: v.load, reps: v.reps, duration_s: v.durationS, distance_m: v.distanceM, load_unit: ex.unit }, ex)}
                </Text>
                <Text style={row.target}>{t ? 'Ziel · tippen zum Ändern' : 'Extra-Satz · tippen zum Ändern'}</Text>
              </Pressable>
              <Pressable
                accessibilityLabel={`Satz ${work.length + i + 1} erledigt`}
                onPress={() => (ok ? log(v) : setEditor({ mode: 'new', values: v, title: `Satz ${work.length + i + 1}` }))}
                hitSlop={6}
                style={({ pressed }) => [row.check, { borderWidth: 2, borderColor: i === 0 ? C.accent : C.surface3 }, pressed && { backgroundColor: C.accentSoft }]}
              >
                <Icon name="check" size={20} color={i === 0 ? C.accent : C.faint} strokeWidth={3} />
              </Pressable>
            </View>
          );
        })}
      </View>

      {drop ? (
        <Card tone="accent" style={{ padding: S.md }}>
          <T v="h3">Dropsatz fällig</T>
          <T v="dim">{drop.reason}</T>
          <Button
            title={`Dropsatz mit ${fmtNum(drop.load)} ${ex.unit}`}
            variant="secondary"
            onPress={() => setEditor({ mode: 'new', values: { ...defaults(0, 'drop'), load: drop.load, reps: null }, title: 'Dropsatz' })}
          />
        </Card>
      ) : null}

      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="Satz" icon="plus" variant="ghost" onPress={() => setExtra((n) => n + 1)} />
        {extra > 0 ? <Button title="Extra entfernen" variant="ghost" onPress={() => setExtra((n) => Math.max(0, n - 1))} /> : null}
      </Row>

      {showFeedback ? (
        <View style={{ gap: 6 }}>
          <Row wrap gap={6}>
            <T v="small" style={{ width: 64 }}>
              Schmerz
            </T>
            <Chip label="Keiner" selected={se.feedback?.pain === 'none'} onPress={() => gym.setFeedback(se.id, { pain: 'none' })} tone="good" />
            <Chip label="Leicht" selected={se.feedback?.pain === 'mild'} onPress={() => gym.setFeedback(se.id, { pain: 'mild' })} tone="warn" />
            <Chip label="Deutlich" selected={se.feedback?.pain === 'clear'} onPress={() => gym.setFeedback(se.id, { pain: 'clear' })} tone="bad" />
          </Row>
          <Row wrap gap={6}>
            <T v="small" style={{ width: 64 }}>
              Technik
            </T>
            <Chip label="Sauber" selected={se.feedback?.form === 'clean'} onPress={() => gym.setFeedback(se.id, { form: 'clean' })} tone="good" />
            <Chip label="OK" selected={se.feedback?.form === 'ok'} onPress={() => gym.setFeedback(se.id, { form: 'ok' })} />
            <Chip label="Unsauber" selected={se.feedback?.form === 'poor'} onPress={() => gym.setFeedback(se.id, { form: 'poor' })} tone="bad" />
          </Row>
        </View>
      ) : null}

      {editor ? (
        <SetEditor
          visible
          onClose={() => setEditor(null)}
          title={editor.mode === 'new' ? editor.title : 'Satz bearbeiten'}
          tracking={ex.tracking_type}
          unit={ex.unit}
          increment={inc}
          reference={editor.mode === 'new' ? (targets[work.length]?.load ?? lastWork?.load_value ?? null) : (editor.set.target?.load ?? null)}
          initial={
            editor.mode === 'new'
              ? editor.values
              : { kind: editor.set.kind, load: editor.set.load_value, reps: editor.set.reps, rir: editor.set.rir, durationS: editor.set.duration_s, distanceM: editor.set.distance_m }
          }
          saveLabel={editor.mode === 'new' ? 'Satz speichern' : 'Speichern'}
          onDelete={
            editor.mode === 'edit'
              ? () => {
                  gym.deleteSet(editor.set.id);
                  setEditor(null);
                }
              : undefined
          }
          onSave={(v) => {
            if (editor.mode === 'new') log(v);
            else gym.updateSet(editor.set.id, { kind: v.kind, load_value: v.load, reps: v.reps, rir: v.rir, duration_s: v.durationS, distance_m: v.distanceM });
            setEditor(null);
          }}
        />
      ) : null}
    </Card>
  );
}

const row = {
  base: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.sm, minHeight: 56, borderRadius: R.md, paddingHorizontal: S.sm, paddingVertical: 6 },
  done: { backgroundColor: 'rgba(54,214,138,0.06)' },
  pending: { backgroundColor: C.surface2 },
  next: { borderWidth: 1, borderColor: C.accent + '66' },
  idx: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.surface3, alignItems: 'center' as const, justifyContent: 'center' as const },
  idxText: { color: C.dim, fontWeight: '800' as const, fontSize: 14 },
  value: { color: C.text, fontSize: 20, fontWeight: '800' as const, fontVariant: ['tabular-nums' as const] },
  target: { color: C.faint, fontSize: 12, marginTop: 1 },
  check: { width: 46, height: 46, borderRadius: 23, alignItems: 'center' as const, justifyContent: 'center' as const },
};
