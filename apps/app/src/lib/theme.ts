import { Appearance } from 'react-native';
import { readLocal } from './local';

const DARK = {
  bg: '#0B0E13',
  surface: '#141922',
  surface2: '#1C2330',
  surface3: '#252E3E',
  border: '#273041',
  text: '#EEF2F7',
  dim: '#9AA6B8',
  faint: '#667286',
  accent: '#FF6A3D',
  accentSoft: 'rgba(255,106,61,0.14)',
  accentText: '#FFB08F',
  onAccent: '#1A0D07',
  good: '#36D68A',
  goodSoft: 'rgba(54,214,138,0.13)',
  warn: '#FFC145',
  warnSoft: 'rgba(255,193,69,0.13)',
  bad: '#FF5C5C',
  badSoft: 'rgba(255,92,92,0.13)',
  blue: '#5AA9FF',
  blueSoft: 'rgba(90,169,255,0.13)',
  overlay: 'rgba(0,0,0,0.6)',
};

const LIGHT: typeof DARK = {
  bg: '#F4F5F7',
  surface: '#FFFFFF',
  surface2: '#EEF0F3',
  surface3: '#E1E5EA',
  border: '#DCE0E6',
  text: '#10141A',
  dim: '#566170',
  faint: '#8791A0',
  accent: '#E8531F',
  accentSoft: 'rgba(232,83,31,0.11)',
  accentText: '#B83E12',
  onAccent: '#FFFFFF',
  good: '#0F9D52',
  goodSoft: 'rgba(15,157,82,0.11)',
  warn: '#B97800',
  warnSoft: 'rgba(185,120,0,0.12)',
  bad: '#D23434',
  badSoft: 'rgba(210,52,52,0.10)',
  blue: '#2470D6',
  blueSoft: 'rgba(36,112,214,0.10)',
  overlay: 'rgba(16,20,26,0.45)',
};

const pref = readLocal().theme ?? 'system';
const scheme = pref === 'system' ? (Appearance.getColorScheme() ?? 'dark') : pref;

/** Chosen once at start; changing the design reloads the app. */
export const IS_DARK = scheme !== 'light';
export const C = IS_DARK ? DARK : LIGHT;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const R = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const MAX_WIDTH = 760;
export const WIDE = 1100;

export const SUPERSET_LABEL = ['A', 'B', 'C', 'D', 'E', 'F'];
/** One color per superset group, readable on both themes */
export const SUPERSET_COLORS = ['#7C6CF2', '#14A3B8', '#E0577D', '#D99A1E', '#3FA34D', '#8A6E5A'];
