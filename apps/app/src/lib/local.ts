import './polyfills';
import type { Lang } from '@gym/core';
import type { ThemePref } from '@gym/data';

/** Device-level preferences (design, language). Read synchronously at start, kept across log-outs. */
export interface LocalPrefs {
  theme?: ThemePref;
  lang?: Lang;
}

const KEY = 'gymlocal:prefs';
const storage = () => (globalThis as { localStorage?: Storage }).localStorage;

export function readLocal(): LocalPrefs {
  try {
    return JSON.parse(storage()?.getItem(KEY) ?? '{}') as LocalPrefs;
  } catch {
    return {};
  }
}

export function writeLocal(p: Partial<LocalPrefs>): void {
  try {
    storage()?.setItem(KEY, JSON.stringify({ ...readLocal(), ...p }));
  } catch {
    // storage full or unavailable: the choice applies until the next start
  }
}

export function deviceLang(): Lang {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale || 'de';
    return loc.toLowerCase().startsWith('de') ? 'de' : 'en';
  } catch {
    return 'de';
  }
}
