import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { C, R, S } from '@/lib/theme';
import { T } from './ui';

export interface Series {
  points: { x: number; y: number }[];
  color: string;
  dots?: boolean;
  strokeWidth?: number;
  dashed?: boolean;
}

/** Simple time series chart. x = timestamp in ms. */
export function LineChart({
  series,
  height = 190,
  yFmt = (v) => String(Math.round(v)),
  xFmt,
}: {
  series: Series[];
  height?: number;
  yFmt?: (v: number) => string;
  xFmt?: (x: number) => string;
}) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));
  const all = series.flatMap((s) => s.points);
  if (!all.length) return null;

  const padL = 44;
  const padR = 12;
  const padT = 12;
  const padB = xFmt ? 24 : 8;
  let xMin = Math.min(...all.map((p) => p.x));
  let xMax = Math.max(...all.map((p) => p.x));
  let yMin = Math.min(...all.map((p) => p.y));
  let yMax = Math.max(...all.map((p) => p.y));
  if (xMax === xMin) {
    xMin -= 86400000;
    xMax += 86400000;
  }
  const span = yMax - yMin || Math.max(1, Math.abs(yMax) * 0.05);
  yMin -= span * 0.12;
  yMax += span * 0.12;
  const iw = Math.max(1, w - padL - padR);
  const ih = height - padT - padB;
  const X = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * iw;
  const Y = (y: number) => padT + (1 - (y - yMin) / (yMax - yMin)) * ih;
  const ticks = [yMin + (yMax - yMin) * 0.12, (yMin + yMax) / 2, yMax - (yMax - yMin) * 0.12];

  return (
    <View onLayout={onLayout} style={{ height, width: '100%' }}>
      {w > 0 ? (
        <Svg width={w} height={height}>
          {ticks.map((t, i) => (
            <Line key={`g${i}`} x1={padL} x2={w - padR} y1={Y(t)} y2={Y(t)} stroke={C.border} strokeWidth={1} />
          ))}
          {ticks.map((t, i) => (
            <SvgText key={`t${i}`} x={padL - 8} y={Y(t) + 4} fill={C.faint} fontSize={11} textAnchor="end">
              {yFmt(t)}
            </SvgText>
          ))}
          {xFmt ? (
            <>
              <SvgText x={padL} y={height - 6} fill={C.faint} fontSize={11} textAnchor="start">
                {xFmt(xMin)}
              </SvgText>
              <SvgText x={w - padR} y={height - 6} fill={C.faint} fontSize={11} textAnchor="end">
                {xFmt(xMax)}
              </SvgText>
            </>
          ) : null}
          {series.map((s, si) => {
            const pts = [...s.points].sort((a, b) => a.x - b.x);
            const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
            return (
              <Path
                key={`s${si}`}
                d={d}
                stroke={s.color}
                strokeWidth={s.strokeWidth ?? 2.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={s.dashed ? '5,5' : undefined}
              />
            );
          })}
          {series.map((s, si) =>
            s.dots
              ? s.points.map((p, i) => (
                  <Circle key={`d${si}-${i}`} cx={X(p.x)} cy={Y(p.y)} r={i === s.points.length - 1 ? 4.5 : 3} fill={s.color} stroke={C.surface} strokeWidth={1.5} />
                ))
              : null,
          )}
        </Svg>
      ) : null}
    </View>
  );
}

/** Vertical bars, e.g. sessions per week, with an optional goal line. */
export function Bars({ data, goal, height = 120, color = C.accent }: { data: { label: string; value: number }[]; goal?: number; height?: number; color?: string }) {
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value), 1);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        {goal ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: (goal / max) * height, borderTopWidth: 1, borderColor: C.warn, borderStyle: 'dashed', opacity: 0.7 }} /> : null}
        {data.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {d.value > 0 ? (
              <Text style={{ color: C.dim, fontSize: 11, marginBottom: 2 }}>{d.value}</Text>
            ) : null}
            <View
              style={{
                width: '100%',
                maxWidth: 28,
                height: Math.max(3, (d.value / max) * (height - 16)),
                borderRadius: 5,
                backgroundColor: d.value === 0 ? C.surface3 : goal && d.value >= goal ? color : color + '88',
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {data.map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: C.faint, fontSize: 10 }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Horizontal bars with labels, e.g. hard sets per muscle. */
export function HBars({ rows, unit = '', target }: { rows: { label: string; value: number; highlight?: boolean }[]; unit?: string; target?: [number, number] }) {
  const max = Math.max(...rows.map((r) => r.value), target?.[1] ?? 0, 1);
  return (
    <View style={{ gap: S.sm }}>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="small" color={r.highlight ? C.text : C.dim}>
              {r.label}
            </T>
            <T v="small" color={C.text}>
              {Number.isInteger(r.value) ? r.value : r.value.toFixed(1).replace('.', ',')}
              {unit}
            </T>
          </View>
          <View style={{ height: 8, borderRadius: R.pill, backgroundColor: C.surface3, overflow: 'hidden' }}>
            {target ? (
              <View style={{ position: 'absolute', left: `${(target[0] / max) * 100}%`, width: `${((target[1] - target[0]) / max) * 100}%`, top: 0, bottom: 0, backgroundColor: C.good + '33' }} />
            ) : null}
            <View style={{ width: `${(r.value / max) * 100}%`, height: '100%', borderRadius: R.pill, backgroundColor: r.highlight ? C.accent : C.blue }} />
          </View>
        </View>
      ))}
    </View>
  );
}
