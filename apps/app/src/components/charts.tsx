import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, PanResponder, Platform, Pressable, ScrollView, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import type { DayColor, VolumeShade } from '@gym/core';
import { fmtNum, type DayInfo } from '@gym/data';
import { t } from '@/lib/i18n';
import { C, R, S } from '@/lib/theme';
import { Icon } from './icons';
import { IconButton, Row, T } from './ui';

const WEB = Platform.OS === 'web';

/** Web: the grid also listens for the pointer leaving it. App: a plain view. */
const HoverBox = ({ onLeave, children, style }: { onLeave: () => void; children: ReactNode; style?: object }) =>
  WEB ? (
    <Pressable onHoverOut={onLeave} style={style} accessible={false}>
      {children}
    </Pressable>
  ) : (
    <View style={style}>{children}</View>
  );

/** One line above a chart: what is under the pointer (web) or the finger (app). */
export function DetailLine({ text, point }: { text: string | null; point?: boolean }) {
  const hint = point ? (WEB ? 'chart.hoverPoint' : 'chart.tapPoint') : WEB ? 'chart.hoverHint' : 'chart.tapHint';
  return (
    <Text numberOfLines={2} style={{ minHeight: 32, color: text ? C.text : C.faint, fontSize: 12, lineHeight: 16, fontWeight: text ? '600' : '400' }}>
      {text ?? t(hint)}
    </Text>
  );
}

export interface Series {
  points: { x: number; y: number }[];
  color: string;
  dots?: boolean;
  strokeWidth?: number;
  dashed?: boolean;
}

/** Time series chart. x = timestamp in ms. With `detail`, pointing at it shows the nearest point of series `hover`. */
export function LineChart({
  series,
  height = 190,
  yFmt = (v) => String(Math.round(v)),
  xFmt,
  detail,
  hover = 0,
}: {
  series: Series[];
  height?: number;
  yFmt?: (v: number) => string;
  xFmt?: (x: number) => string;
  detail?: (p: { x: number; y: number }, i: number) => string;
  hover?: number;
}) {
  const [w, setW] = useState(0);
  const [active, setActive] = useState<number | null>(null);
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
  const hp = detail ? [...(series[hover]?.points ?? [])].sort((a, b) => a.x - b.x) : [];
  const ap = active != null ? hp[active] : undefined;
  const hs = series[hover];

  return (
    <View style={{ gap: 4 }}>
      {detail ? <DetailLine point text={ap ? detail(ap, active!) : null} /> : null}
      <View onLayout={onLayout} style={{ height, width: '100%' }}>
        {w > 0 ? (
          <Svg width={w} height={height}>
            {ticks.map((tk, i) => (
              <Line key={`g${i}`} x1={padL} x2={w - padR} y1={Y(tk)} y2={Y(tk)} stroke={C.border} strokeWidth={1} />
            ))}
            {ticks.map((tk, i) => (
              <SvgText key={`t${i}`} x={padL - 8} y={Y(tk) + 4} fill={C.faint} fontSize={11} fontFamily="sans-serif" textAnchor="end">
                {yFmt(tk)}
              </SvgText>
            ))}
            {xFmt ? (
              <>
                <SvgText x={padL} y={height - 6} fill={C.faint} fontSize={11} fontFamily="sans-serif" textAnchor="start">
                  {xFmt(xMin)}
                </SvgText>
                <SvgText x={w - padR} y={height - 6} fill={C.faint} fontSize={11} fontFamily="sans-serif" textAnchor="end">
                  {xFmt(xMax)}
                </SvgText>
              </>
            ) : null}
            {ap ? <Line x1={X(ap.x)} x2={X(ap.x)} y1={padT} y2={padT + ih} stroke={C.dim} strokeWidth={1} strokeDasharray="3,3" /> : null}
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
            {ap && hs ? <Circle cx={X(ap.x)} cy={Y(ap.y)} r={6} fill={hs.color === C.faint ? C.text : hs.color} stroke={C.surface} strokeWidth={2} /> : null}
          </Svg>
        ) : null}
        {detail && w > 0 ? (
          <HoverBox onLeave={() => setActive(null)} style={{ position: 'absolute', left: 0, top: 0, width: w, height }}>
            {hp.map((p, i) => {
              const left = i === 0 ? 0 : (X(hp[i - 1]!.x) + X(p.x)) / 2;
              const right = i === hp.length - 1 ? w : (X(p.x) + X(hp[i + 1]!.x)) / 2;
              return (
                <Pressable
                  key={i}
                  accessibilityLabel={detail(p, i)}
                  onHoverIn={() => setActive(i)}
                  onPress={() => setActive((a) => (a === i ? null : i))}
                  style={{ position: 'absolute', left, width: Math.max(1, right - left), top: 0, bottom: 0 }}
                />
              );
            })}
          </HoverBox>
        ) : null}
      </View>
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
            {d.value > 0 ? <Text style={{ color: C.dim, fontSize: 11, marginBottom: 2 }}>{d.value}</Text> : null}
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
              {fmtNum(r.value, 1)}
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

/**
 * Colors of the volume bands. The training days use the same palette. 'open' (a running week below
 * the recommendation) is only an outline, 'other' (a muscle that is not rated) a neutral grey.
 */
export const BAND_COLOR: Record<VolumeShade, string> = {
  none: C.surface2,
  low: C.bad + 'aa',
  moderate: C.warn + 'aa',
  target: C.good + 'cc',
  high: C.blue + 'cc',
  open: 'transparent',
  other: C.faint + '66',
};

/** Dot colors in the octagon: unrated areas grey, a rated area without a set red. */
const DOT_COLOR = (s: VolumeShade) => (s === 'none' || s === 'other' || s === 'open' ? C.faint : BAND_COLOR[s]);

export const DAY_COLOR: Record<DayColor, string> = {
  blue: BAND_COLOR.high,
  green: BAND_COLOR.target,
  yellow: BAND_COLOR.moderate,
  red: BAND_COLOR.low,
};

/** Gold for the star of a weight increase, with a dark rim so it shows on yellow too. */
export const STAR_COLOR = '#F5C518';

/** Small colored square with a label, for legends. `outline` draws an empty frame instead. */
export function LegendItem({ color, label, star, outline }: { color?: string; label: string; star?: boolean; outline?: boolean }) {
  return (
    <Row gap={6}>
      {star ? (
        <Text style={{ color: STAR_COLOR, fontSize: 13, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 1.5 }}>★</Text>
      ) : outline ? (
        <View style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 1.5, borderColor: C.faint }} />
      ) : (
        <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
      )}
      <T v="small">{label}</T>
    </Row>
  );
}

/** Keeps a sideways scroller at its right end (the newest weeks). */
function EndScroller({ children }: { children: ReactNode }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}>
      {children}
    </ScrollView>
  );
}

/**
 * Muscles × weeks, each cell colored by its volume band. Pointing at a cell or a column label shows
 * the details above the grid. With `cell` the cells have a fixed width and the weeks scroll sideways.
 */
export function Heatmap({
  rows,
  columns,
  band,
  detail,
  colDetail,
  rowLabelWidth = 108,
  cell,
  columnsTitle,
}: {
  rows: { key: string; label: string; values: number[]; strong?: boolean; right?: string }[];
  columns: string[];
  /** label under the row names, for the column header row (e.g. "KW") */
  columnsTitle?: string;
  band: (v: number, strong: boolean, col: number) => VolumeShade;
  detail?: (row: number, col: number) => string;
  colDetail?: (col: number) => string;
  rowLabelWidth?: number;
  cell?: number;
}) {
  const [active, setActive] = useState<{ r: number; c: number } | null>(null);
  const H = cell ? 22 : 18;
  const cellBox = cell ? { width: cell } : { flex: 1 };
  const toggle = (r: number, c: number) => setActive((a) => (a && a.r === r && a.c === c ? null : { r, c }));
  const text = active ? (active.r < 0 ? (colDetail?.(active.c) ?? null) : (detail?.(active.r, active.c) ?? null)) : null;
  const hasRight = rows.some((r) => r.right != null);

  const grid = (
    <View style={{ gap: 3, ...(cell ? {} : { flex: 1 }) }}>
      {rows.map((r, ri) => (
        <View key={r.key} style={{ flexDirection: 'row', gap: 3, height: H }}>
          {r.values.map((v, ci) => {
            const on = !!active && active.c === ci && (active.r === ri || active.r < 0);
            const shade = band(v, !!r.strong, ci);
            const open = shade === 'open';
            const muted = open || shade === 'other';
            return (
              <Pressable
                key={ci}
                accessibilityLabel={`${r.label} ${columns[ci]}: ${fmtNum(v, 1)}`}
                onHoverIn={() => setActive({ r: ri, c: ci })}
                onPress={() => toggle(ri, ci)}
                style={{
                  ...cellBox,
                  height: H,
                  borderRadius: 3,
                  backgroundColor: BAND_COLOR[shade],
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: on ? 2 : open ? 1.5 : 0,
                  borderColor: on ? C.text : C.faint,
                }}
              >
                {v > 0 ? <Text style={{ color: muted ? C.dim : C.text, fontSize: cell ? 11 : 9, fontWeight: '700' }}>{Math.round(v)}</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 3, height: 16 }}>
        {columns.map((c, ci) => (
          <Pressable key={ci} onHoverIn={() => setActive({ r: -1, c: ci })} onPress={() => toggle(-1, ci)} style={{ ...cellBox, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: active?.c === ci ? C.text : C.faint, fontSize: 9, fontWeight: active?.c === ci ? '700' : '400' }} numberOfLines={1}>
              {c}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ gap: 6 }}>
      {detail ? <DetailLine text={text} /> : null}
      <HoverBox onLeave={() => setActive(null)} style={{ flexDirection: 'row', gap: 3 }}>
        <View style={{ width: rowLabelWidth, gap: 3 }}>
          {rows.map((r) => (
            <Text key={r.key} style={{ height: H, lineHeight: H, color: r.strong ? C.text : C.dim, fontSize: 12, fontWeight: r.strong ? '700' : '500' }} numberOfLines={1}>
              {r.label}
            </Text>
          ))}
          <Text style={{ height: 16, lineHeight: 16, color: C.faint, fontSize: 9 }}>{columnsTitle ?? ''}</Text>
        </View>
        {cell ? <View style={{ flex: 1 }}>{<EndScroller>{grid}</EndScroller>}</View> : grid}
        {hasRight ? (
          <View style={{ width: 34, gap: 3 }}>
            {rows.map((r) => (
              <Text key={r.key} style={{ height: H, lineHeight: H, textAlign: 'right', color: C.text, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {r.right}
              </Text>
            ))}
          </View>
        ) : null}
      </HoverBox>
    </View>
  );
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Training days, one square per day, Monday at the top. Color = how much of the plan got done,
 * gold star = a weight went up. Pointing at a day shows what happened.
 */
export function CalendarHeatmap({
  days,
  weeks = 26,
  endIso,
  detail,
  monthLabel,
  weekdayLabels,
  cell,
}: {
  days: Map<string, DayInfo>;
  weeks?: number;
  endIso: string;
  detail: (date: string, info: DayInfo | undefined) => string;
  monthLabel: (d: Date) => string;
  /** Monday first */
  weekdayLabels: string[];
  cell?: number;
}) {
  const [active, setActive] = useState<string | null>(null);
  const end = new Date(endIso);
  const monday = new Date(end.getFullYear(), end.getMonth(), end.getDate() - ((end.getDay() + 6) % 7));
  const cols: { key: string; date: Date; future: boolean }[][] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const col: { key: string; date: Date; future: boolean }[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * w + d);
      col.push({ key: ymd(day), date: day, future: day > end });
    }
    cols.push(col);
  }
  const box = cell ? { width: cell, height: cell } : { aspectRatio: 1 };
  const colBox = cell ? { width: cell } : { flex: 1 };
  const starSize = cell ? Math.round(cell * 0.62) : 8;
  const activeInfo = active ? days.get(active) : undefined;

  const grid = (
    <View style={{ gap: 3, ...(cell ? {} : { flex: 1 }) }}>
      <View style={{ height: 14, ...(cell ? { width: cols.length * (cell + 3) } : {}) }}>
        {cols.map((col, i) => {
          const first = col[0]!.date;
          if (!(first.getDate() <= 7 || (i === 0 && first.getDate() <= 21))) return null;
          return (
            <Text key={i} style={{ position: 'absolute', left: cell ? i * (cell + 3) : `${(i / cols.length) * 100}%`, color: C.faint, fontSize: 9 }} numberOfLines={1}>
              {monthLabel(first)}
            </Text>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {cols.map((col, i) => (
          <View key={i} style={{ ...colBox, gap: 3 }}>
            {col.map((c) => {
              const info = days.get(c.key);
              const on = active === c.key;
              return (
                <Pressable
                  key={c.key}
                  disabled={c.future}
                  accessibilityLabel={detail(c.key, info)}
                  onHoverIn={() => setActive(c.key)}
                  onPress={() => setActive((a) => (a === c.key ? null : c.key))}
                  style={{
                    ...box,
                    borderRadius: 2,
                    backgroundColor: c.future ? 'transparent' : info ? DAY_COLOR[info.color] : C.surface2,
                    borderWidth: on ? 2 : 0,
                    borderColor: C.text,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {info?.increases.length ? (
                    <Text style={{ color: STAR_COLOR, fontSize: starSize, lineHeight: starSize + 2, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 1.5 }}>★</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );

  const rowH = cell ?? 0;
  return (
    <View style={{ gap: 6 }}>
      <DetailLine text={active ? detail(active, activeInfo) : null} />
      <HoverBox onLeave={() => setActive(null)} style={{ flexDirection: 'row', gap: 4 }}>
        <View style={{ width: 18, gap: 3, paddingTop: 17 }}>
          {weekdayLabels.map((l, i) => (
            <Text key={i} style={{ color: C.faint, fontSize: 8, ...(cell ? { height: rowH, lineHeight: rowH } : { flex: 1 }) }} numberOfLines={1}>
              {i % 2 === 0 ? l : ''}
            </Text>
          ))}
        </View>
        {cell ? <View style={{ flex: 1 }}>{<EndScroller>{grid}</EndScroller>}</View> : grid}
      </HoverBox>
    </View>
  );
}

/**
 * Octagon of hard sets per week across eight body areas. Background zones in the volume colors:
 * red inside 4, yellow up to 10, green up to 18.5, blue beyond. The dashed line is the comparison.
 */
export function Radar({
  keys,
  values,
  compare,
  size,
  label,
  band,
}: {
  keys: string[];
  values: Record<string, number>;
  compare?: Record<string, number> | null;
  size: number;
  label: (k: string) => string;
  band: (v: number, key: string) => VolumeShade;
}) {
  const n = keys.length;
  const cx = size / 2;
  const cy = size / 2;
  const pad = Math.max(62, Math.round(size * 0.22));
  const R0 = size / 2 - pad;
  const vals = keys.map((k) => values[k] ?? 0);
  const cmp = compare ? keys.map((k) => compare[k] ?? 0) : [];
  const max = Math.max(22, ...vals.map((v) => v * 1.12), ...cmp.map((v) => v * 1.12));
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number) => {
    const r = (R0 * Math.min(v, max)) / max;
    return [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))] as const;
  };
  const ring = (v: number) => keys.map((_, i) => pt(i, v).join(',')).join(' ');
  const poly = (vs: number[]) => vs.map((v, i) => pt(i, v).join(',')).join(' ');
  const fs = size < 400 ? 11 : 13;

  return (
    <Svg width={size} height={size}>
      <Polygon points={ring(max)} fill={C.blue + '1c'} stroke={C.border} strokeWidth={1} />
      <Polygon points={ring(18.5)} fill={C.good + '1c'} stroke={C.border} strokeWidth={1} strokeDasharray="4,3" />
      <Polygon points={ring(10)} fill={C.warn + '22'} stroke={C.border} strokeWidth={1} strokeDasharray="4,3" />
      <Polygon points={ring(4)} fill={C.bad + '26'} stroke={C.border} strokeWidth={1} strokeDasharray="4,3" />
      {keys.map((_, i) => {
        const [x, y] = pt(i, max);
        return <Line key={`a${i}`} x1={cx} y1={cy} x2={x} y2={y} stroke={C.border} strokeWidth={1} />;
      })}
      <SvgText x={cx + 4} y={pt(0, 4)[1] + 10} fill={C.faint} fontSize={9} fontFamily="sans-serif">
        4
      </SvgText>
      <SvgText x={cx + 4} y={pt(0, 10)[1] + 10} fill={C.faint} fontSize={9} fontFamily="sans-serif">
        10
      </SvgText>
      <SvgText x={cx + 4} y={pt(0, 18.5)[1] + 10} fill={C.faint} fontSize={9} fontFamily="sans-serif">
        19
      </SvgText>
      {compare ? <Polygon points={poly(cmp)} fill="none" stroke={C.dim} strokeWidth={1.5} strokeDasharray="5,4" /> : null}
      <Polygon points={poly(vals)} fill={C.accent + '40'} stroke={C.accent} strokeWidth={2.5} strokeLinejoin="round" />
      {vals.map((v, i) => {
        const [x, y] = pt(i, v);
        return <Circle key={`p${i}`} cx={x} cy={y} r={4.5} fill={DOT_COLOR(band(v, keys[i]!))} stroke={C.surface} strokeWidth={1.5} />;
      })}
      {keys.map((k, i) => {
        const a = ang(i);
        const x = cx + (R0 + 10) * Math.cos(a);
        const y = cy + (R0 + 10) * Math.sin(a);
        const anchor = Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
        // two lines (name, value); above the shape the block grows upwards, below it downwards
        const top = Math.sin(a) < -0.3 ? y - fs * 1.9 : Math.sin(a) > 0.3 ? y + fs : y - fs * 0.35;
        return (
          <G key={`l${i}`}>
            <SvgText x={x} y={top} fill={C.dim} fontSize={fs} fontFamily="sans-serif" textAnchor={anchor}>
              {label(k)}
            </SvgText>
            <SvgText x={x} y={top + fs * 1.25} fill={C.text} fontSize={fs + 1} fontWeight="700" fontFamily="sans-serif" textAnchor={anchor}>
              {fmtNum(vals[i]!, 1)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Slider over a list of steps (sessions), with buttons for single steps. Drag or tap on the track. */
export function StepSlider({ count, index, onChange }: { count: number; index: number; onChange: (i: number) => void }) {
  const [w, setW] = useState(0);
  const wRef = useRef(0);
  const cb = useRef(onChange);
  cb.current = onChange;
  const pos = (x: number) => Math.max(0, Math.min(count - 1, Math.round((x / Math.max(1, wRef.current)) * (count - 1))));
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => cb.current(pos(e.nativeEvent.locationX)),
        onPanResponderMove: (e) => cb.current(pos(e.nativeEvent.locationX)),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count],
  );
  const frac = count > 1 ? index / (count - 1) : 1;
  return (
    <Row gap={S.sm}>
      <IconButton name="left" label={t('chart.prev')} onPress={() => onChange(Math.max(0, index - 1))} />
      <View
        style={{ flex: 1, height: 32, justifyContent: 'center' }}
        onLayout={(e) => {
          wRef.current = e.nativeEvent.layout.width;
          setW(e.nativeEvent.layout.width);
        }}
        {...responder.panHandlers}
      >
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: C.surface3 }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: frac * w, height: 4, borderRadius: 2, backgroundColor: C.accent }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, frac * w - 9), width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, borderWidth: 3, borderColor: C.surface }} />
      </View>
      <IconButton name="right" label={t('chart.next')} onPress={() => onChange(Math.min(count - 1, index + 1))} />
    </Row>
  );
}

/** Large view of a chart: a centered panel on the web, full screen in the app. */
export function ZoomModal({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} onRequestClose={onClose} animationType={WEB ? 'fade' : 'slide'} transparent={WEB} statusBarTranslucent>
      <View style={WEB ? { flex: 1, backgroundColor: C.overlay, alignItems: 'center', justifyContent: 'center', padding: S.xl } : { flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={WEB ? { width: '100%', maxWidth: 1100, maxHeight: '92%', backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: C.border, overflow: 'hidden' } : { flex: 1 }}>
          <Row style={{ justifyContent: 'space-between', paddingHorizontal: S.lg, paddingVertical: S.md, borderBottomWidth: 1, borderColor: C.border }}>
            <T v="h2" style={{ flex: 1 }}>
              {title}
            </T>
            <IconButton name="close" label={t('ui.close')} onPress={onClose} />
          </Row>
          <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.md }}>{visible ? children : null}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Button that opens the large view, for chart headers. */
export function ZoomButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('chart.zoom')} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ padding: 6, borderRadius: R.sm, backgroundColor: hovered ? C.surface2 : 'transparent' }, pressed && { opacity: 0.6 }]}>
      <Icon name="expand" size={18} color={C.dim} />
    </Pressable>
  );
}

/** Tiny trend line without axes */
export function Sparkline({ values, width = 72, height = 24, color = C.accent }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length < 2) return <View style={{ width, height }} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * (width - 4) + 2).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

export const PERIODS = [
  { key: '1m', days: 31 },
  { key: '3m', days: 92 },
  { key: '6m', days: 183 },
  { key: '1y', days: 366 },
  { key: 'all', days: 100000 },
] as const;
export type PeriodKey = (typeof PERIODS)[number]['key'];
