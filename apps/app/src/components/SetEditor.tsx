import { checkLoad, type SetKind, type TrackingType, type Unit } from '@gym/core';
import { fmtNum, parseNum } from '@gym/data';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { C, R, S } from '@/lib/theme';
import { Button, Card, Chip, IconButton, Row, Sheet, T } from './ui';

export interface SetValues {
  kind: SetKind;
  load: number | null;
  reps: number | null;
  rir: number | null;
  durationS: number | null;
  distanceM: number | null;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

export function NumberStepper({
  label,
  value,
  onChange,
  step,
  min = 0,
  suffix,
  decimals = 2,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  step: number;
  min?: number;
  suffix?: string;
  decimals?: number;
}) {
  const fmt = (v: number | null) => (v == null ? '' : fmtNum(v, decimals));
  const [text, setText] = useState(fmt(value));
  useEffect(() => {
    if (parseNum(text) !== value) setText(fmt(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const bump = (dir: 1 | -1) => onChange(round3(Math.max(min, (value ?? 0) + dir * step)));
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label">{label}</T>
        {suffix ? <T v="small">{suffix}</T> : null}
      </Row>
      <Row gap={S.sm}>
        <IconButton name="minus" label={`${label} weniger`} onPress={() => bump(-1)} bg={C.surface2} color={C.text} size={24} />
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t);
            if (!t.trim()) onChange(null);
            else {
              const v = parseNum(t);
              if (v != null) onChange(v);
            }
          }}
          keyboardType="decimal-pad"
          inputMode="decimal"
          selectTextOnFocus
          placeholder="–"
          placeholderTextColor={C.faint}
          selectionColor={C.accent}
          style={{ flex: 1, minWidth: 0, width: 10, minHeight: 52, borderRadius: R.md, backgroundColor: C.surface2, color: C.text, fontSize: 26, fontWeight: '800', textAlign: 'center', borderWidth: 1, borderColor: C.border }}
        />
        <IconButton name="plus" label={`${label} mehr`} onPress={() => bump(1)} bg={C.surface2} color={C.text} size={24} />
      </Row>
    </View>
  );
}

const KINDS: { k: SetKind; label: string }[] = [
  { k: 'normal', label: 'Arbeitssatz' },
  { k: 'warmup', label: 'Aufwärmen' },
  { k: 'drop', label: 'Dropsatz' },
  { k: 'failure', label: 'Bis Versagen' },
];

export function SetEditor({
  visible,
  onClose,
  title,
  tracking,
  unit,
  increment,
  initial,
  reference,
  onSave,
  onDelete,
  saveLabel = 'Speichern',
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  tracking: TrackingType;
  unit: Unit;
  increment: number;
  initial: SetValues;
  reference: number | null;
  onSave: (v: SetValues) => void;
  onDelete?: () => void;
  saveLabel?: string;
}) {
  const [v, setV] = useState<SetValues>(initial);
  useEffect(() => {
    if (visible) setV(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const set = (p: Partial<SetValues>) => setV((cur) => ({ ...cur, ...p }));

  const showLoad = tracking === 'weight_reps';
  const showReps = tracking === 'weight_reps' || tracking === 'reps_only';
  const showDur = tracking === 'duration' || tracking === 'distance_duration' || tracking === 'floors_duration';
  const durInMin = tracking !== 'duration';
  const warning = showLoad && v.load != null ? checkLoad(v.load, reference, increment) : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Row>
          {onDelete ? <Button title="Löschen" variant="danger" icon="trash" onPress={onDelete} /> : null}
          <Button title={saveLabel} icon="check" onPress={() => onSave(v)} flex big />
        </Row>
      }
    >
      <Row wrap>
        {KINDS.map((k) => (
          <Chip key={k.k} label={k.label} selected={v.kind === k.k} onPress={() => set({ kind: k.k })} />
        ))}
      </Row>
      {showLoad ? <NumberStepper label="Gewicht" suffix={`${unit}, Stufe ${fmtNum(increment)}`} value={v.load} step={increment} onChange={(load) => set({ load })} /> : null}
      {warning ? (
        <Card tone="warn" style={{ padding: S.md }}>
          <T>{warning.message}</T>
          {warning.suggestion != null ? (
            <Row>
              <Button title={`${fmtNum(warning.suggestion)} ${unit} übernehmen`} variant="secondary" onPress={() => set({ load: warning.suggestion })} />
            </Row>
          ) : null}
        </Card>
      ) : null}
      {showReps ? <NumberStepper label="Wiederholungen" value={v.reps} step={1} decimals={0} onChange={(reps) => set({ reps: reps == null ? null : Math.round(reps) })} /> : null}
      {showDur ? (
        <NumberStepper
          label={durInMin ? 'Dauer' : 'Dauer'}
          suffix={durInMin ? 'Minuten' : 'Sekunden'}
          value={v.durationS == null ? null : durInMin ? Math.round((v.durationS / 60) * 10) / 10 : v.durationS}
          step={durInMin ? 1 : 5}
          decimals={1}
          onChange={(x) => set({ durationS: x == null ? null : Math.round(durInMin ? x * 60 : x) })}
        />
      ) : null}
      {tracking === 'distance_duration' ? (
        <NumberStepper label="Strecke" suffix="km" value={v.distanceM == null ? null : v.distanceM / 1000} step={0.1} decimals={2} onChange={(x) => set({ distanceM: x == null ? null : Math.round(x * 1000) })} />
      ) : null}
      {showReps ? (
        <View style={{ gap: 6 }}>
          <T v="label">Reserve (RIR, optional)</T>
          <Row wrap>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <Chip key={n} label={n === 5 ? '5+' : String(n)} selected={v.rir === n} onPress={() => set({ rir: v.rir === n ? null : n })} />
            ))}
          </Row>
          <T v="small">Wie viele Wiederholungen wären noch gegangen?</T>
        </View>
      ) : null}
    </Sheet>
  );
}
