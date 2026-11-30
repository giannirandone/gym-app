import { localDate, fmtDay, fmtRelativeDay } from '@gym/data';
import { View } from 'react-native';
import { C, R, S } from '@/lib/theme';
import { IconButton, T } from './ui';

export function shiftDay(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return localDate(new Date(y!, (m ?? 1) - 1, (d ?? 1) + days));
}

export function ymdToDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1, 12);
}

/** Date without a native picker: step day by day, can't go past maxDate. */
export function DayPicker({ label, value, onChange, maxDate, minDate }: { label?: string; value: string; onChange: (ymd: string) => void; maxDate?: string; minDate?: string }) {
  const canNext = !maxDate || value < maxDate;
  const canPrev = !minDate || value > minDate;
  const d = ymdToDate(value);
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="label">{label}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <IconButton name="left" label="Einen Tag früher" onPress={() => canPrev && onChange(shiftDay(value, -1))} bg={C.surface2} color={canPrev ? C.text : C.faint} />
        <View style={{ flex: 1, minHeight: 44, borderRadius: R.md, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <T v="h3">{fmtDay(d)}</T>
          <T v="small">{fmtRelativeDay(d)}</T>
        </View>
        <IconButton name="right" label="Einen Tag später" onPress={() => canNext && onChange(shiftDay(value, 1))} bg={C.surface2} color={canNext ? C.text : C.faint} />
      </View>
    </View>
  );
}
