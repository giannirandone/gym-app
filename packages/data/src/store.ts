import { TABLES, type AnyRow, type RowMap, type TableName } from './rows';

/** Minimal synchronous key-value storage (localStorage on web, SQLite-backed polyfill on Android). */
export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PendingEntry {
  table: TableName;
  id: string;
  rev: number;
}

const PREFIX = 'gym1:';
const SEP = '\u0001';
const key = (table: TableName, id: string) => `${table}${SEP}${id}`;

type Tables = { [T in TableName]: Map<string, RowMap[T]> };

/**
 * In-memory copy of all rows of the signed-in user, persisted to KV.
 * Local writes are marked dirty until the sync engine has pushed them.
 * Remote rows never overwrite rows with unsent local changes.
 */
export class Store {
  version = 0;
  cursors: Partial<Record<TableName, string>> = {};
  meta: Record<string, string> = {};

  private data = {} as Tables;
  private tableVersion = {} as Record<TableName, number>;
  private cache = new Map<TableName, { v: number; rows: AnyRow[] }>();
  private dirty = new Map<string, number>();
  private rev = 0;
  private listeners = new Set<() => void>();
  private changeListeners = new Set<(local: boolean) => void>();
  private toPersist = new Set<TableName>();
  private metaDirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private kv: KV | null, private nowIso: () => string = () => new Date().toISOString()) {
    for (const t of TABLES) {
      (this.data as Record<TableName, Map<string, AnyRow>>)[t] = new Map();
      this.tableVersion[t] = 0;
    }
  }

  /** Read everything from storage. Call once before use. */
  load(): void {
    if (!this.kv) return;
    for (const t of TABLES) {
      const raw = safeGet(this.kv, PREFIX + 't:' + t);
      if (!raw) continue;
      try {
        const rows = JSON.parse(raw) as AnyRow[];
        const m = this.data[t] as Map<string, AnyRow>;
        for (const r of rows) m.set(r.id, r);
      } catch {
        // corrupt cache: ignore, the next pull restores it
      }
    }
    const parse = <X>(k: string, dflt: X): X => {
      const raw = safeGet(this.kv!, PREFIX + k);
      if (!raw) return dflt;
      try {
        return JSON.parse(raw) as X;
      } catch {
        return dflt;
      }
    };
    this.dirty = new Map(parse<[string, number][]>('dirty', []));
    this.rev = Math.max(0, ...this.dirty.values());
    this.cursors = parse('cursors', {});
    this.meta = parse('meta', {});
    this.version++;
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  /** Called after every change; local = true for writes made on this device. */
  onChange(fn: (local: boolean) => void): () => void {
    this.changeListeners.add(fn);
    return () => this.changeListeners.delete(fn);
  }

  get<T extends TableName>(table: T, id: string | null | undefined): RowMap[T] | undefined {
    if (!id) return undefined;
    return this.data[table].get(id) as RowMap[T] | undefined;
  }

  /** All rows that are not soft-deleted. The array is stable until the table changes. */
  all<T extends TableName>(table: T): RowMap[T][] {
    const v = this.tableVersion[table];
    const hit = this.cache.get(table);
    if (hit && hit.v === v) return hit.rows as RowMap[T][];
    const rows: RowMap[T][] = [];
    for (const r of this.data[table].values()) if (!r.deleted_at) rows.push(r as RowMap[T]);
    this.cache.set(table, { v, rows });
    return rows;
  }

  /** Local write of a full row. */
  put<T extends TableName>(table: T, row: RowMap[T]): RowMap[T] {
    const r = { ...row, updated_at: this.nowIso() } as RowMap[T];
    (this.data[table] as Map<string, RowMap[T]>).set(r.id, r);
    this.dirty.set(key(table, r.id), ++this.rev);
    this.metaDirty = true;
    this.bump(table, true);
    return r;
  }

  patch<T extends TableName>(table: T, id: string, changes: Partial<RowMap[T]>): RowMap[T] | undefined {
    const cur = this.get(table, id);
    if (!cur) return undefined;
    return this.put(table, { ...cur, ...changes });
  }

  /** Soft delete, so the deletion syncs to other devices. */
  remove(table: TableName, id: string): void {
    const cur = this.get(table, id);
    if (cur && !cur.deleted_at) this.put(table, { ...cur, deleted_at: this.nowIso() } as never);
  }

  /** Rows from the server. Rows with unsent local changes win until they are pushed. */
  applyRemote<T extends TableName>(table: T, rows: RowMap[T][]): number {
    const m = this.data[table] as Map<string, RowMap[T]>;
    let changed = 0;
    for (const r of rows) {
      if (this.dirty.has(key(table, r.id))) continue;
      const cur = m.get(r.id);
      if (cur && cur.updated_at === r.updated_at) continue;
      m.set(r.id, r);
      changed++;
    }
    if (changed) this.bump(table, false);
    return changed;
  }

  pending(): PendingEntry[] {
    const out: PendingEntry[] = [];
    for (const [k, rev] of this.dirty) {
      const i = k.indexOf(SEP);
      out.push({ table: k.slice(0, i) as TableName, id: k.slice(i + 1), rev });
    }
    return out;
  }

  pendingCount(): number {
    return this.dirty.size;
  }

  /** Clear dirty flags, unless the row changed again while it was being pushed. */
  markPushed(entries: PendingEntry[]): void {
    for (const e of entries) {
      const k = key(e.table, e.id);
      if (this.dirty.get(k) === e.rev) this.dirty.delete(k);
    }
    this.metaDirty = true;
    this.schedulePersist();
    this.emit(false);
  }

  setCursor(table: TableName, iso: string): void {
    this.cursors[table] = iso;
    this.metaDirty = true;
    this.schedulePersist();
  }

  setMeta(k: string, v: string | null): void {
    if (v == null) delete this.meta[k];
    else this.meta[k] = v;
    this.metaDirty = true;
    this.schedulePersist();
    this.emit(false);
  }

  /** Forget everything (logout or a different account). */
  clear(): void {
    for (const t of TABLES) {
      this.data[t].clear();
      this.tableVersion[t]++;
      if (this.kv) safeRemove(this.kv, PREFIX + 't:' + t);
    }
    this.cache.clear();
    this.dirty.clear();
    this.cursors = {};
    this.meta = {};
    if (this.kv) for (const k of ['dirty', 'cursors', 'meta']) safeRemove(this.kv, PREFIX + k);
    this.version++;
    this.emit(false);
  }

  /** Write pending changes to storage now (e.g. when the app goes to the background). */
  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (!this.kv) {
      this.toPersist.clear();
      return;
    }
    for (const t of this.toPersist) {
      safeSet(this.kv, PREFIX + 't:' + t, JSON.stringify([...this.data[t].values()]));
    }
    this.toPersist.clear();
    if (this.metaDirty) {
      safeSet(this.kv, PREFIX + 'dirty', JSON.stringify([...this.dirty]));
      safeSet(this.kv, PREFIX + 'cursors', JSON.stringify(this.cursors));
      safeSet(this.kv, PREFIX + 'meta', JSON.stringify(this.meta));
      this.metaDirty = false;
    }
  }

  private bump(table: TableName, local: boolean): void {
    this.tableVersion[table]++;
    this.cache.delete(table);
    this.toPersist.add(table);
    this.schedulePersist();
    this.emit(local);
  }

  private emit(local: boolean): void {
    this.version++;
    for (const fn of this.listeners) fn();
    for (const fn of this.changeListeners) fn(local);
  }

  private schedulePersist(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 250);
  }
}

function safeGet(kv: KV, k: string): string | null {
  try {
    return kv.getItem(k);
  } catch {
    return null;
  }
}
function safeSet(kv: KV, k: string, v: string): void {
  try {
    kv.setItem(k, v);
  } catch {
    // storage full or unavailable: data stays in memory and on the server
  }
}
function safeRemove(kv: KV, k: string): void {
  try {
    kv.removeItem(k);
  } catch {
    // ignore
  }
}
