import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { TABLES, type AnyRow, type TableName } from './rows';
import type { PendingEntry, Store } from './store';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncAt: string | null;
  error: string | null;
  pending: number;
  live: boolean;
}

export interface SyncOptions {
  userId: () => string | null;
  pageSize?: number;
  /** Re-read this window before the cursor, so late commits are not missed. */
  overlapMs?: number;
  pushChunk?: number;
}

/**
 * Offline-first sync: push dirty rows (upsert by id, parents first),
 * then pull everything changed since the per-table cursor. Last write wins.
 */
export class SyncEngine {
  state: SyncState;
  private running: Promise<void> | null = null;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private channel: RealtimeChannel | null = null;
  private listeners = new Set<() => void>();
  private offStore: () => void;
  private readonly pageSize: number;
  private readonly overlapMs: number;
  private readonly pushChunk: number;

  constructor(private store: Store, private client: SupabaseClient, private opts: SyncOptions) {
    this.pageSize = opts.pageSize ?? 1000;
    this.overlapMs = opts.overlapMs ?? 60_000;
    this.pushChunk = opts.pushChunk ?? 200;
    this.state = { status: 'idle', lastSyncAt: store.meta.lastSyncAt ?? null, error: null, pending: store.pendingCount(), live: false };
    this.offStore = store.onChange((local) => {
      if (this.state.pending !== store.pendingCount()) this.setState({ pending: store.pendingCount() });
      if (local) this.schedule(1200);
    });
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  schedule(ms = 1200): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.syncNow();
    }, ms);
  }

  /** Run a full sync. Concurrent calls coalesce into one extra run. */
  syncNow(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.runOnce();
      } while (this.again);
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  startRealtime(): void {
    if (this.channel) return;
    try {
      this.channel = this.client
        .channel('gym-sync')
        .on('postgres_changes' as never, { event: '*', schema: 'public' } as never, () => this.schedule(400))
        .subscribe((status: string) => {
          this.setState({ live: status === 'SUBSCRIBED' });
          if (status === 'SUBSCRIBED') this.schedule(200);
        });
    } catch {
      this.channel = null;
    }
  }

  stopRealtime(): void {
    if (this.channel) {
      void this.client.removeChannel(this.channel);
      this.channel = null;
    }
    this.setState({ live: false });
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.stopRealtime();
    this.offStore();
    this.listeners.clear();
  }

  private setState(p: Partial<SyncState>): void {
    this.state = { ...this.state, ...p };
    for (const fn of this.listeners) fn();
  }

  private async runOnce(): Promise<void> {
    const uid = this.opts.userId();
    if (!uid) return;
    this.setState({ status: 'syncing', error: null });
    try {
      await this.push(uid);
      await this.pull();
      const now = new Date().toISOString();
      this.store.setMeta('lastSyncAt', now);
      this.setState({ status: 'idle', lastSyncAt: now, pending: this.store.pendingCount() });
    } catch (e) {
      const msg = errorMessage(e);
      this.setState({ status: isOffline(e) ? 'offline' : 'error', error: msg, pending: this.store.pendingCount() });
    }
  }

  private async push(uid: string): Promise<void> {
    const byTable = new Map<TableName, PendingEntry[]>();
    for (const e of this.store.pending()) {
      const list = byTable.get(e.table) ?? [];
      list.push(e);
      byTable.set(e.table, list);
    }
    for (const table of TABLES) {
      const entries = byTable.get(table);
      if (!entries?.length) continue;
      for (let i = 0; i < entries.length; i += this.pushChunk) {
        const chunk = entries.slice(i, i + this.pushChunk);
        const rows: AnyRow[] = [];
        const sent: PendingEntry[] = [];
        for (const e of chunk) {
          const r = this.store.get(table, e.id);
          if (!r) {
            sent.push(e);
            continue;
          }
          rows.push({ ...r, user_id: r.user_id ?? uid });
          sent.push(e);
        }
        if (rows.length) {
          const { error } = await this.client.from(table).upsert(rows as never, { onConflict: 'id' });
          if (error) throw error;
        }
        this.store.markPushed(sent);
      }
    }
  }

  private async pull(): Promise<void> {
    for (const table of TABLES) {
      const cursor = this.store.cursors[table];
      const since = cursor ? new Date(new Date(cursor).getTime() - this.overlapMs).toISOString() : null;
      let from = 0;
      let maxTs: string | null = cursor ?? null;
      for (;;) {
        let q = this.client.from(table).select('*');
        if (since) q = q.gt('updated_at', since);
        const { data, error } = await q
          .order('updated_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + this.pageSize - 1);
        if (error) throw error;
        const rows = (data ?? []) as AnyRow[];
        if (rows.length) this.store.applyRemote(table, rows as never);
        for (const r of rows) if (!maxTs || Date.parse(r.updated_at) > Date.parse(maxTs)) maxTs = r.updated_at;
        if (rows.length < this.pageSize) break;
        from += this.pageSize;
      }
      if (maxTs && maxTs !== cursor) this.store.setCursor(table, maxTs);
    }
  }
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}

export function isOffline(e: unknown): boolean {
  const m = errorMessage(e);
  return /network|fetch|failed to fetch|timeout|timed out|offline|ENOTFOUND|ECONNREFUSED/i.test(m);
}
