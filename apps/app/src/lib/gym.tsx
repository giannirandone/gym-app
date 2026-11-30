import { Gym, Store, SyncEngine, useDerived, useSyncState, type Derived, type SyncState } from '@gym/data';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { kv, supabase } from './supabase';
import { LANG, t } from './i18n';
import { cancelReminder, scheduleReminder } from './notify';
import { fmtTime } from '@gym/data';

interface GymCtx {
  gym: Gym;
  sync: SyncEngine;
  email: string | null;
  signOut: () => Promise<void>;
}

const Ctx = createContext<GymCtx | null>(null);

export function GymProvider({ session, children }: { session: Session; children: ReactNode }) {
  const uid = session.user.id;
  const email = session.user.email ?? null;

  const value = useMemo<GymCtx>(() => {
    const store = new Store(kv());
    store.load();
    if (store.meta.userId && store.meta.userId !== uid) store.clear();
    store.setMeta('userId', uid);
    const gym = new Gym(store, () => uid);
    const sync = new SyncEngine(store, supabase, { userId: () => uid });
    const signOut = async () => {
      sync.dispose();
      store.clear();
      store.flush();
      await supabase.auth.signOut();
    };
    return { gym, sync, email, signOut };
  }, [uid, email]);

  useEffect(() => {
    const { gym, sync } = value;
    let alive = true;
    (async () => {
      await sync.syncNow();
      if (!alive) return;
      if (sync.state.status === 'idle') {
        gym.ensureSettings({ lang: LANG });
        // new accounts start with a library of exercises (never with routines)
        if (!gym.store.all('sessions').length) gym.ensureStarterExercises();
      }
      sync.startRealtime();
    })();
    const interval = setInterval(() => sync.schedule(0), 120_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        supabase.auth.startAutoRefresh();
        sync.schedule(0);
      } else {
        gym.store.flush();
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => {
      alive = false;
      clearInterval(interval);
      sub.remove();
      sync.dispose();
      gym.store.flush();
    };
  }, [value]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Reminder before the next planned session (Android), if switched on in the settings. */
export function ReminderSync() {
  const { d } = useGym();
  const at = d.upcoming ? Date.parse(d.upcoming.planned_start) : null;
  const min = d.prefs.reminderMin ?? 0;
  const name = d.upcoming?.routine_id ? (d.routines.find((r) => r.id === d.upcoming!.routine_id)?.name ?? '') : '';
  useEffect(() => {
    if (!at || !min) {
      void cancelReminder();
      return;
    }
    void scheduleReminder(at - min * 60000, t('reminder.title', { time: fmtTime(new Date(at)) }), name || t('reminder.body'));
  }, [at, min, name]);
  return null;
}

export function useGym(): GymCtx & { d: Derived } {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('GymProvider missing');
  const d = useDerived(ctx.gym);
  return { ...ctx, d };
}

export function useSync(): SyncState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('GymProvider missing');
  return useSyncState(ctx.sync);
}
