import { checkLoad, isAlwaysDrop, suggestDropset, type Performance, type Target, type Unit } from '@gym/core';
import { fmtNum, parseNum, type CarryNoteRow, type ExerciseRow, type SessionExerciseRow, type SetLogRow } from '@gym/data';
import { memo, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { t } from '@/lib/i18n';
import { tap } from '@/lib/haptics';
import { C, R, S } from '@/lib/theme';

const isWork = (s: { kind: string }) => s.kind === 'normal' || s.kind === 'failure';

export interface ExerciseBlockProps {
  se: SessionExerciseRow;
  ex: ExerciseRow;
  sets: SetLogRow[];
  lastPerf: Performance | undefined;
  /** "A1" etc. and the group color, when part of a superset */
  superset: { label: string; color: string; partner: string | null } | null;
  carry: CarryNoteRow[];
  routineNote: string | null;
  onLog: (se: SessionExerciseRow, input: { kind?: SetLogRow['kind']; load: number | null; reps: number | null }) => void;
  onUpdate: (set: SetLogRow, changes: Partial<Pick<SetLogRow, 'load_value' | 'reps'>>) => void;
  onUnlog: (set: SetLogRow) => void;
  onSetMenu: (se: SessionExerciseRow, set: SetLogRow) => void;
  onMenu: (se: SessionExerciseRow) => void;
  onResolveCarry: (id: string) => void;
}

/** One exercise as a compact table: set · previous · kg · reps · check. Extras live behind the menus. */
export const ExerciseBlock = memo(function ExerciseBlock(p: ExerciseBlockProps) {
  const { se, ex, sets } = p;
  const unit = ex.unit;
  const plan = se.plan;
  const targets: Target[] = plan?.targets ?? [];
  const work = sets.filter(isWork);
  const warm = sets.filter((s) => s.kind === 'warmup');
  const drops = sets.filter((s) => s.kind === 'drop');
  const [extra, setExtra] = useState(0);
  const [showNote, setShowNote] = useState(false);
  const rows = Math.max(targets.length, work.length) + extra;
  const prevWork = (p.lastPerf?.sets ?? []).filter(isWork);
  const skipped = se.status === 'skipped';
  const weighted = ex.tracking_type === 'weight_reps';
  const repsOnly = ex.tracking_type === 'reps_only';

  const lastWork = work[work.length - 1];
  const allDone = targets.length > 0 && work.length >= targets.length;
  const drop = allDone && !drops.length && lastWork ? suggestDropset({ kind: lastWork.kind, load: lastWork.load_value, unit, reps: lastWork.reps, rir: lastWork.rir }, plan?.dropset, Number(ex.increment) || 2.5) : null;

  const rangeText = plan?.repMin != null && plan?.repMax != null ? `${plan.repMin}–${plan.repMax}` : null;
  const meta = [
    targets.length ? t('session.setsPlanned', { count: targets.length }) : null,
    rangeText ? t('session.repRange', { range: rangeText }) : null,
    plan?.targetRir != null ? `RIR ${plan.targetRir}` : null,
    plan?.restSeconds ? t('session.rest', { time: fmtRest(plan.restSeconds) }) : null,
    plan?.dropset ? (isAlwaysDrop(plan.dropset) ? t('session.dropAlways') : t('session.dropFrom', { reps: plan.dropset.triggerReps })) : null,
  ].filter(Boolean);

  return (
    <View style={{ flexDirection: 'row', opacity: skipped ? 0.5 : 1 }}>
      {p.superset ? <View style={{ width: 4, borderRadius: 2, backgroundColor: p.superset.color, marginRight: S.md }} /> : null}
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: S.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            {p.superset ? (
              <Text style={{ color: p.superset.color, fontSize: 12, fontWeight: '800', letterSpacing: 0.4 }}>
                {t('session.superset', { label: p.superset.label })}
                {p.superset.partner ? ` · ${t('session.with', { name: p.superset.partner })}` : ''}
              </Text>
            ) : null}
            <Text style={{ color: C.accentText, fontSize: 18, fontWeight: '800' }} numberOfLines={2}>
              {ex.name}
            </Text>
            {meta.length ? (
              <Text style={{ color: C.dim, fontSize: 13 }} numberOfLines={2}>
                {meta.join(' · ')}
              </Text>
            ) : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('session.exerciseMenu')} onPress={() => p.onMenu(se)} hitSlop={10} style={({ pressed }) => [{ width: 40, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: R.sm }, pressed && { backgroundColor: C.surface2 }]}>
            <Icon name="dots" size={22} color={C.dim} />
          </Pressable>
        </View>

        {skipped ? <Text style={{ color: C.dim, fontSize: 14 }}>{t('session.skipped', { reason: se.skip_reason ? `: ${skipLabel(se.skip_reason)}` : '' })}</Text> : null}

        {p.carry.map((c) => (
          <Pressable key={c.id} onPress={() => p.onResolveCarry(c.id)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.warnSoft, borderRadius: R.sm, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Icon name="note" size={15} color={C.warn} />
            <Text style={{ color: C.text, fontSize: 14, flex: 1 }}>{c.text}</Text>
            <Text style={{ color: C.dim, fontSize: 12 }}>{t('session.done')}</Text>
          </Pressable>
        ))}

        {p.routineNote || plan?.reason ? (
          <Pressable onPress={() => setShowNote((v) => !v)} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
            <Icon name={showNote ? 'down' : 'right'} size={15} color={C.faint} />
            <Text style={{ color: C.dim, fontSize: 13, flex: 1 }} numberOfLines={showNote ? undefined : 1}>
              {[p.routineNote, plan?.reason].filter(Boolean).join(' · ')}
            </Text>
          </Pressable>
        ) : null}

        {!skipped ? (
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 }}>
              <Text style={[col.set, head]}>{t('session.colSet')}</Text>
              <Text style={[col.prev, head]}>{t('session.colPrev')}</Text>
              {weighted ? <Text style={[col.num, head]}>{unit}</Text> : null}
              <Text style={[col.num, head]}>{repsOnly || weighted ? t('session.colReps') : t('session.colValue')}</Text>
              <View style={col.check} />
            </View>
            {warm.map((s) => (
              <SetRow key={s.id} label="W" tone={C.warn} unit={unit} weighted={weighted} prev={null} target={null} set={s} increment={Number(ex.increment) || 2.5} lastLoad={null} onLog={() => undefined} onUpdate={(c) => p.onUpdate(s, c)} onUnlog={() => p.onUnlog(s)} onLabel={() => p.onSetMenu(se, s)} />
            ))}
            {Array.from({ length: rows }, (_, i) => {
              const s = work[i];
              const prev = prevWork[i] ?? null;
              const target = targets[i] ?? targets[targets.length - 1] ?? null;
              return (
                <SetRow
                  key={s?.id ?? `row-${i}`}
                  label={String(i + 1)}
                  unit={unit}
                  weighted={weighted}
                  prev={prev ? fmtPrev(prev.load, prev.reps, weighted) : null}
                  target={target}
                  set={s ?? null}
                  increment={Number(ex.increment) || 2.5}
                  lastLoad={prev?.load ?? null}
                  onLog={(load, reps) => p.onLog(se, { load, reps })}
                  onUpdate={(c) => s && p.onUpdate(s, c)}
                  onUnlog={() => s && p.onUnlog(s)}
                  onLabel={() => s && p.onSetMenu(se, s)}
                />
              );
            })}
            {drops.map((s) => (
              <SetRow key={s.id} label="D" tone={C.blue} unit={unit} weighted={weighted} prev={null} target={null} set={s} increment={Number(ex.increment) || 2.5} lastLoad={null} onLog={() => undefined} onUpdate={(c) => p.onUpdate(s, c)} onUnlog={() => p.onUnlog(s)} onLabel={() => p.onSetMenu(se, s)} />
            ))}
            {drop ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.blueSoft, borderRadius: R.sm, padding: S.sm, marginTop: 4 }}>
                <Text style={{ color: C.text, fontSize: 14, flex: 1 }}>{drop.reason}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tap();
                    p.onLog(se, { kind: 'drop', load: drop.load, reps: null });
                  }}
                  style={({ pressed }) => [{ paddingHorizontal: 12, height: 36, borderRadius: R.sm, backgroundColor: C.blue, justifyContent: 'center' }, pressed && { opacity: 0.7 }]}
                >
                  <Text style={{ color: '#fff', fontWeight: '800' }}>{t('session.addDrop')}</Text>
                </Pressable>
              </View>
            ) : null}
            <Pressable onPress={() => setExtra((n) => n + 1)} style={({ pressed }) => [{ height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: R.sm, marginTop: 2 }, pressed && { backgroundColor: C.surface2 }]}>
              <Text style={{ color: C.dim, fontWeight: '700' }}>+ {t('session.addSet')}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const head = { color: C.faint, fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.3, textTransform: 'uppercase' as const };
const col = {
  set: { width: 36, textAlign: 'center' as const },
  prev: { flex: 1, minWidth: 0 },
  num: { width: 66, textAlign: 'center' as const },
  check: { width: 44 },
};

function fmtPrev(load: number | null, reps: number | null, weighted: boolean): string {
  if (!weighted) return reps != null ? `${reps}` : '–';
  return `${load == null ? '–' : fmtNum(load)} × ${reps ?? '–'}`;
}

function fmtRest(s: number): string {
  return s % 60 === 0 ? `${s / 60}:00` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function skipLabel(code: string | null): string {
  if (!code) return '';
  const k = `skip.${code}`;
  const v = t(k);
  return v === k ? code : v;
}

interface SetRowProps {
  label: string;
  tone?: string;
  unit: Unit;
  weighted: boolean;
  prev: string | null;
  target: Target | null;
  set: SetLogRow | null;
  increment: number;
  lastLoad: number | null;
  onLog: (load: number | null, reps: number | null) => void;
  onUpdate: (c: Partial<Pick<SetLogRow, 'load_value' | 'reps'>>) => void;
  onUnlog: () => void;
  onLabel: () => void;
}

function SetRow(p: SetRowProps) {
  const done = !!p.set;
  const [load, setLoad] = useState(p.set?.load_value != null ? fmtNum(Number(p.set.load_value)) : '');
  const [reps, setReps] = useState(p.set?.reps != null ? String(p.set.reps) : '');
  const [warn, setWarn] = useState<{ message: string; suggestion: number | null } | null>(null);
  const repsRef = useRef<ComponentRef<typeof TextInput>>(null);

  // keep the fields in sync when the set changes elsewhere (undo, other device)
  useEffect(() => {
    setLoad(p.set?.load_value != null ? fmtNum(Number(p.set.load_value)) : '');
    setReps(p.set?.reps != null ? String(p.set.reps) : '');
  }, [p.set?.load_value, p.set?.reps, p.set?.id]);

  const targetLoad = p.target?.load ?? null;
  const targetReps = p.target?.reps ?? null;

  const commitLoad = () => {
    const v = parseNum(load);
    if (load.trim() && v != null) {
      const w = checkLoad(v, p.lastLoad ?? targetLoad, p.increment);
      setWarn(w);
    } else setWarn(null);
    if (done && v !== (p.set!.load_value == null ? null : Number(p.set!.load_value))) p.onUpdate({ load_value: v });
  };
  const commitReps = () => {
    const v = parseNum(reps);
    if (done && v !== p.set!.reps) p.onUpdate({ reps: v == null ? null : Math.round(v) });
  };

  const check = () => {
    tap();
    if (done) {
      p.onUnlog();
      return;
    }
    const l = p.weighted ? (parseNum(load) ?? targetLoad) : null;
    const r = parseNum(reps) ?? targetReps;
    p.onLog(l, r == null ? null : Math.round(r));
  };

  const bg = done ? C.goodSoft : 'transparent';
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: bg, borderRadius: R.sm, paddingVertical: 3 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('session.setMenu', { n: p.label })} onPress={done ? p.onLabel : undefined} style={[col.set, { height: 40, justifyContent: 'center', borderRadius: R.sm }]}>
          <Text style={{ color: p.tone ?? (done ? C.good : C.dim), fontWeight: '800', fontSize: 15, textAlign: 'center' }}>{p.label}</Text>
        </Pressable>
        <Text style={[col.prev, { color: C.faint, fontSize: 14, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {p.prev ?? '–'}
        </Text>
        {p.weighted ? (
          <NumField value={load} placeholder={targetLoad != null ? fmtNum(targetLoad) : ''} onChange={setLoad} onBlur={commitLoad} decimal onSubmit={() => repsRef.current?.focus()} done={done} />
        ) : null}
        <NumField inputRef={repsRef} value={reps} placeholder={targetReps != null ? String(targetReps) : ''} onChange={setReps} onBlur={commitReps} done={done} onSubmit={check} />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={t('session.checkSet', { n: p.label })}
          onPress={check}
          hitSlop={6}
          style={({ pressed }) => [col.check, { height: 40, borderRadius: R.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.good : C.surface2 }, pressed && { opacity: 0.7 }]}
        >
          <Icon name="check" size={22} color={done ? C.onAccent : C.faint} strokeWidth={2.6} />
        </Pressable>
      </View>
      {warn ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingLeft: 42, paddingVertical: 4 }}>
          <Icon name="warning" size={14} color={C.warn} />
          <Text style={{ color: C.warn, fontSize: 13, flex: 1 }}>{warn.message}</Text>
          {warn.suggestion != null ? (
            <Pressable
              onPress={() => {
                const v = warn.suggestion!;
                setLoad(fmtNum(v));
                setWarn(null);
                if (done) p.onUpdate({ load_value: v });
              }}
            >
              <Text style={{ color: C.accentText, fontWeight: '800', fontSize: 13 }}>{t('session.useValue', { value: fmtNum(warn.suggestion) })}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function NumField({
  value,
  placeholder,
  onChange,
  onBlur,
  onSubmit,
  decimal,
  done,
  inputRef,
}: {
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  onSubmit?: () => void;
  decimal?: boolean;
  done: boolean;
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  return (
    <TextInput
      ref={inputRef}
      value={value}
      onChangeText={onChange}
      onBlur={onBlur}
      onSubmitEditing={onSubmit}
      placeholder={placeholder}
      placeholderTextColor={done ? C.dim : C.faint}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      returnKeyType={decimal ? 'next' : 'done'}
      selectTextOnFocus
      maxLength={6}
      style={{
        width: col.num.width,
        height: 40,
        minWidth: 0,
        borderRadius: R.sm,
        backgroundColor: done ? 'transparent' : C.surface2,
        color: C.text,
        fontSize: 17,
        fontWeight: '700',
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
        paddingHorizontal: 4,
      }}
    />
  );
}
