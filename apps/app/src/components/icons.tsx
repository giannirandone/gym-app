import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from '@/lib/theme';

export type IconName =
  | 'home'
  | 'history'
  | 'chart'
  | 'body'
  | 'more'
  | 'check'
  | 'plus'
  | 'minus'
  | 'close'
  | 'right'
  | 'left'
  | 'up'
  | 'down'
  | 'timer'
  | 'trophy'
  | 'flame'
  | 'dots'
  | 'edit'
  | 'trash'
  | 'pause'
  | 'calendar'
  | 'sync'
  | 'dumbbell'
  | 'note'
  | 'star'
  | 'starFilled'
  | 'skip'
  | 'search'
  | 'play'
  | 'info'
  | 'warning'
  | 'target'
  | 'medal'
  | 'upload'
  | 'gear'
  | 'external'
  | 'bolt'
  | 'moon'
  | 'undo'
  | 'link'
  | 'grid'
  | 'expand'
  | 'radar';

const PATHS: Record<IconName, string> = {
  home: 'M3.5 11 12 4l8.5 7v8.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z',
  history: 'M12 7.5V12l3 2 M3.5 12a8.5 8.5 0 1 0 2.6-6.1 M3.5 4v4h4',
  chart: 'M4 4v15.5h16 M7.5 15l3.5-4.5 3 2.5 4.5-6',
  body: 'M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5z M4.5 20.5c.6-3.9 3.6-6.5 7.5-6.5s6.9 2.6 7.5 6.5',
  more: 'M4 6.5h16 M4 12h16 M4 17.5h16',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12 M18 6 6 18',
  right: 'M9 5.5l6.5 6.5L9 18.5',
  left: 'M15 5.5 8.5 12l6.5 6.5',
  up: 'M5.5 15 12 8.5l6.5 6.5',
  down: 'M5.5 9 12 15.5 18.5 9',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 9v4.5l2.5 1.5 M9.5 2.5h5',
  trophy: 'M8 4h8v5.5a4 4 0 0 1-8 0z M8 5.5H5a3 3 0 0 0 3.2 4.2 M16 5.5h3a3 3 0 0 1-3.2 4.2 M12 13.5V17 M8.5 20.5h7 M9.5 17h5v3.5h-5z',
  flame: 'M12 3c.8 3.6 5.5 5.3 5.5 10.3a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.3.4 2 1.4 3.1 2.6 3.2C11.4 8.3 11 5.9 12 3z',
  dots: 'M5.5 12h.01 M12 12h.01 M18.5 12h.01',
  edit: 'M4.5 19.5h4l10-10-4-4-10 10z M13 7l4 4',
  trash: 'M4.5 7h15 M9.5 7V4.5h5V7 M6.5 7l1 12.5h9l1-12.5 M10 11v5.5 M14 11v5.5',
  pause: 'M9 5.5v13 M15 5.5v13',
  calendar: 'M4 9.5h16 M8 3v4 M16 3v4 M5 5.5h14a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z',
  sync: 'M19.5 12A7.5 7.5 0 0 1 6.3 16.9 M4.5 12A7.5 7.5 0 0 1 17.7 7.1 M18 3.5V7.5h-4 M6 20.5v-4h4',
  dumbbell: 'M6.5 7v10 M17.5 7v10 M3.5 9.5v5 M20.5 9.5v5 M6.5 12h11',
  note: 'M6 3.5h8.5l4 4V20a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z M14 3.5V8h4.5 M8.5 12.5h7 M8.5 16h5',
  star: 'M12 3.8l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.5l-5 2.7 1-5.6-4.1-3.9 5.6-.7z',
  starFilled: 'M12 3.8l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.5l-5 2.7 1-5.6-4.1-3.9 5.6-.7z',
  skip: 'M6 6.5l7 5.5-7 5.5z M17 6.5v11',
  search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M15.5 15.5l5 5',
  play: 'M7.5 5.5v13l11-6.5z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5.5 M12 7.5h.01',
  warning: 'M12 4 2.8 19.5h18.4z M12 10v4.5 M12 17h.01',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M12 12h.01',
  medal: 'M8 3.5h3l1 4 M16 3.5h-3l-1 4 M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 12.5l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z',
  upload: 'M12 15.5V4 M7.5 8.5 12 4l4.5 4.5 M4.5 15v4a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-1.7 1l-.3 2h-4l-.3-2a7 7 0 0 1-1.7-1l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-3l-1.6-1.2 2-3.4 1.9.7a7 7 0 0 1 1.7-1l.3-2h4l.3 2a7 7 0 0 1 1.7 1l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 3z',
  external: 'M14 4.5h5.5V10 M19.5 4.5 11 13 M17 13.5V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V9.5A1.5 1.5 0 0 1 6 8h5.5',
  bolt: 'M13 3 5 13.5h6.5L10.5 21 19 10.5h-6.5z',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  undo: 'M9 14.5 4 9.5l5-5 M4 9.5h10.5a5.5 5.5 0 0 1 0 11H11',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6 M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6',
  grid: 'M4.5 4.5h6v6h-6z M13.5 4.5h6v6h-6z M4.5 13.5h6v6h-6z M13.5 13.5h6v6h-6z',
  expand: 'M4 9.5V4h5.5 M14.5 4H20v5.5 M20 14.5V20h-5.5 M9.5 20H4v-5.5',
  radar: 'M12 3l6.4 2.6L21 12l-2.6 6.4L12 21l-6.4-2.6L3 12l2.6-6.4z M12 8l3 4-3 4-3.5-4z',
};

const FILLED: Partial<Record<IconName, boolean>> = { starFilled: true, play: true, bolt: false };

export function Icon({ name, size = 22, color = C.text, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const filled = FILLED[name];
  if (name === 'dots') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx={5.5} cy={12} r={1.8} fill={color} />
        <Circle cx={12} cy={12} r={1.8} fill={color} />
        <Circle cx={18.5} cy={12} r={1.8} fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
    </Svg>
  );
}

/** App mark: three rising bars. */
export function Logo({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={8} y={26} width={8} height={14} rx={2.5} fill={C.accent} opacity={0.5} />
      <Rect x={20} y={18} width={8} height={22} rx={2.5} fill={C.accent} opacity={0.78} />
      <Rect x={32} y={9} width={8} height={31} rx={2.5} fill={C.accent} />
    </Svg>
  );
}
