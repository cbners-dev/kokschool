import { SEED_COLLECTIONS, SEED_SETTINGS, useDataStore, type Student } from '@/store/useDataStore';
import { supabase } from '@/lib/supabase';
import { normaliseClassName } from '@/lib/classes';

/**
 * Two-way bridge between the Zustand data store and Supabase.
 *
 * - On sign-in the app seeds the database once (from the pristine demo data)
 *   and hydrates the store from the rows the signed-in user may see.
 * - Every local mutation is diffed by reference and written back (upsert or
 *   delete).  Row Level Security decides what each role is allowed to do.
 * - Visitors who are not signed in can still submit the public admissions and
 *   contact forms; only those two collections are written in anonymous mode.
 */

type CollectionKey = keyof typeof SEED_COLLECTIONS;

export const COLLECTION_KEYS = Object.keys(SEED_COLLECTIONS) as CollectionKey[];

const ANON_COLLECTIONS: CollectionKey[] = ['applications', 'enquiries'];

type Row = {
  collection: string;
  record_id: string;
  division: string | null;
  owner_ids: string[];
  data: unknown;
};

type Item = Record<string, unknown> & { id: string };

type DataState = ReturnType<typeof useDataStore.getState>;

/* --------------------------- save feedback bus ---------------------------- */

export type SyncStatus = 'saving' | 'saved' | 'error';

export interface SyncEventDetail {
  status: SyncStatus;
  message?: string;
  count?: number;
}

/** Window event fired whenever a write to Supabase starts, succeeds or fails.
 *  The global `<SaveToast />` listens to this so every save anywhere in the
 *  portal gets the same animated feedback. */
export const SYNC_EVENT = 'kok:sync-status';

function emitSync(detail: SyncEventDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<SyncEventDetail>(SYNC_EVENT, { detail }));
}

const clone = <T>(value: T): T =>
  typeof structuredClone === 'function' ? structuredClone(value) : (JSON.parse(JSON.stringify(value)) as T);

function ownerIdsFor(collection: string, item: Item): string[] {
  if (collection === 'students') return [item.id];
  if (typeof item.studentId === 'string' && item.studentId) return [item.studentId];
  return [];
}

/** Stable database key for a collection item. Most records carry an `id`,
 *  while attendance rows are keyed by their student. */
export function recordIdFor(collection: string, item: Item): string {
  if (typeof item.id === 'string' && item.id) return item.id;
  if (collection === 'attendance' && typeof item.studentId === 'string') return item.studentId;
  return '';
}

function toRow(collection: string, item: Item): Row | null {
  const recordId = recordIdFor(collection, item);
  if (!recordId) {
    console.warn(`[sync] skipping ${collection} row without a stable id`, item);
    return null;
  }
  const division = typeof item.division === 'string' && item.division ? item.division : null;
  return {
    collection,
    record_id: recordId,
    division,
    owner_ids: ownerIdsFor(collection, item),
    data: item,
  };
}

function settingsRow(key: string, value: unknown): Row {
  return { collection: 'settings', record_id: key, division: null, owner_ids: [], data: value };
}

export function buildSeedRows(): Row[] {
  const rows: Row[] = [];
  for (const key of COLLECTION_KEYS) {
    for (const item of SEED_COLLECTIONS[key] as unknown as Item[]) {
      const row = toRow(key, item);
      if (row) rows.push(row);
    }
  }
  for (const [key, value] of Object.entries(SEED_SETTINGS)) {
    rows.push(settingsRow(key, value));
  }
  return rows;
}

/* ------------------------------- hydration -------------------------------- */

let suppress = false;
let mode: 'anon' | 'auth' = 'anon';
let bootPromise: Promise<void> | null = null;
let bootedForUser: string | null = null;
let seedAttempted = false;

function orderByLocal(collection: string, local: Item[], incoming: Item[]): Item[] {
  const order = new Map(local.map((item, index) => [recordIdFor(collection, item), index]));
  return incoming
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const ai = order.get(recordIdFor(collection, a.item));
      const bi = order.get(recordIdFor(collection, b.item));
      if (ai === undefined && bi === undefined) return a.index - b.index;
      if (ai === undefined) return 1;
      if (bi === undefined) return -1;
      return ai - bi;
    })
    .map(({ item }) => item);
}

function normaliseClassReferences(item: Item): Item {
  let next: Item | null = null;
  if (typeof item.className === 'string') {
    const className = normaliseClassName(item.className);
    if (className !== item.className) next = { ...item, className };
  }
  for (const key of ['classes', 'classNames']) {
    const list = item[key];
    if (!Array.isArray(list)) continue;
    let changed = false;
    const normalised = list.map((value) => {
      if (typeof value !== 'string') return value;
      const mapped = normaliseClassName(value);
      if (mapped !== value) changed = true;
      return mapped;
    });
    if (changed) next = { ...(next ?? item), [key]: normalised };
  }
  return next ?? item;
}

function reconcileStudentFees(students: Item[], payments: Item[]): Item[] {
  const totals = new Map<string, number>();
  for (const p of payments) {
    const sid = typeof p.studentId === 'string' ? p.studentId : '';
    const amount = typeof p.amount === 'number' ? p.amount : Number(p.amount ?? 0);
    if (!sid || !Number.isFinite(amount)) continue;
    totals.set(sid, (totals.get(sid) ?? 0) + amount);
  }
  return students.map((s) => {
    const sid = typeof s.id === 'string' ? s.id : '';
    const summed = totals.get(sid);
    if (summed === undefined) return s;
    // Never lower a stored total: some students carry an opening balance that
    // is not backed by individual payment rows. Payments only raise it.
    const current = typeof s.feesPaid === 'number' ? s.feesPaid : 0;
    const nextPaid = Math.max(current, summed);
    if (nextPaid === current) return s;
    return { ...s, feesPaid: nextPaid };
  });
}

function applyRows(rows: Row[]) {
  const byCollection = new Map<string, Item[]>();
  const settings = new Map<string, unknown>();

  for (const row of rows) {
    if (row.collection === 'settings') {
      settings.set(row.record_id, row.data);
      continue;
    }
    const list = byCollection.get(row.collection) ?? [];
    list.push(row.data as Item);
    byCollection.set(row.collection, list);
  }

  const state = useDataStore.getState();
  const patch: Record<string, unknown> = {};

  for (const key of COLLECTION_KEYS) {
    const local = state[key] as unknown as Item[];
    patch[key] = orderByLocal(key, local, byCollection.get(key) ?? []).map(normaliseClassReferences);
  }

  // Reconcile student feesPaid from the payment ledger so totals always add up.
  if (Array.isArray(patch.students) && Array.isArray(patch.payments)) {
    patch.students = reconcileStudentFees(patch.students as Item[], patch.payments as Item[]);
  }

  if (settings.has('pointsConfig')) patch.pointsConfig = settings.get('pointsConfig');
  if (settings.has('platformSettings')) patch.platformSettings = settings.get('platformSettings');
  if (settings.has('engagementSettings')) patch.engagementSettings = settings.get('engagementSettings');
  if (settings.has('paymentPublicConfig')) patch.paymentPublicConfig = settings.get('paymentPublicConfig');
  if (settings.has('teacherAssignments')) patch.teacherAssignments = settings.get('teacherAssignments');
  if (settings.has('people')) patch.people = settings.get('people');

  suppress = true;
  useDataStore.setState(patch as unknown as Partial<DataState>);
  suppress = false;
}

async function fetchRows(): Promise<Row[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('documents')
    .select('collection, record_id, division, owner_ids, data');
  if (error) throw error;
  return (data ?? []) as Row[];
}

async function ensureSeeded(): Promise<void> {
  if (!supabase || seedAttempted) return;
  seedAttempted = true;

  const { data: empty, error } = await supabase.rpc('documents_is_empty');
  if (error) {
    seedAttempted = false;
    console.warn('[sync] could not check seed state:', error.message);
    return;
  }
  if (!empty) return;

  const rows = buildSeedRows();
  const { data, error: seedError } = await supabase.rpc('seed_documents', { p_rows: rows });
  if (seedError) {
    seedAttempted = false;
    console.warn('[sync] seeding failed:', seedError.message);
    return;
  }
  if (typeof data === 'number') console.info(`[sync] seeded ${data} rows into Supabase`);
}

async function hydrate(userId?: string): Promise<void> {
  if (!supabase) return;
  if (bootPromise) return bootPromise;

  bootPromise = (async () => {
    try {
      await ensureSeeded();
      const rows = await fetchRows();
      if (rows.length === 0) {
        // Never wipe the portal with an empty dataset when the cloud database
        // is still empty (for example after a failed seed call): keep the
        // bundled data on screen until seeding succeeds.
        const { data: stillEmpty, error: emptyError } = await supabase.rpc('documents_is_empty');
        if (!emptyError && stillEmpty === true) {
          console.warn('[sync] database is still empty; keeping local data');
          return;
        }
      }
      applyRows(rows);
      bootedForUser = userId ?? null;
    } catch (error) {
      console.warn('[sync] hydration failed:', error);
    } finally {
      bootPromise = null;
    }
  })();

  return bootPromise;
}

/** Seed once and hydrate the store for the signed-in user. */
export function bootstrapData(userId?: string): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (userId && bootedForUser === userId) return Promise.resolve();
  return hydrate(userId);
}

/** Force a re-read from Supabase (used after a server-verified payment). */
export function refreshData(userId?: string): Promise<void> {
  if (!supabase) return Promise.resolve();
  bootedForUser = null;
  return hydrate(userId);
}

/** Restore the pristine demo dataset (used on sign-out to avoid data leaks). */
export function resetDataToSeed() {
  clearPending();
  const patch: Record<string, unknown> = {};
  for (const key of COLLECTION_KEYS) patch[key] = clone(SEED_COLLECTIONS[key]);
  patch.pointsConfig = clone(SEED_SETTINGS.pointsConfig);
  patch.platformSettings = clone(SEED_SETTINGS.platformSettings);
  patch.engagementSettings = clone(SEED_SETTINGS.engagementSettings);
  patch.paymentPublicConfig = clone(SEED_SETTINGS.paymentPublicConfig);
  patch.teacherAssignments = clone(SEED_SETTINGS.teacherAssignments);
  patch.people = clone((SEED_SETTINGS as any).people ?? []);

  suppress = true;
  useDataStore.setState(patch as unknown as Partial<DataState>);
  suppress = false;
  bootedForUser = null;
}

/* ----------------------------- write-through ------------------------------ */

const pendingUpserts = new Map<string, Row>();
const pendingDeletes = new Map<string, Set<string>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

function schedule() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushQueues();
  }, 600);
}

function enqueue(row: Row) {
  const key = `${row.collection}:${row.record_id}`;
  pendingUpserts.set(key, row);
  pendingDeletes.get(row.collection)?.delete(row.record_id);
  emitSync({ status: 'saving' });
  schedule();
}

function enqueueDelete(collection: string, id: string) {
  pendingUpserts.delete(`${collection}:${id}`);
  const set = pendingDeletes.get(collection) ?? new Set<string>();
  set.add(id);
  pendingDeletes.set(collection, set);
  emitSync({ status: 'saving' });
  schedule();
}

function clearPending() {
  pendingUpserts.clear();
  pendingDeletes.clear();
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}

async function flushQueues() {
  if (!supabase || flushing) return;
  if (!pendingUpserts.size && !pendingDeletes.size) return;

  flushing = true;
  const upserts = [...pendingUpserts.values()];
  const deletes = [...pendingDeletes.entries()].map(([collection, ids]) => [collection, [...ids]] as const);
  pendingUpserts.clear();
  pendingDeletes.clear();

  try {
    for (const [collection, ids] of deletes) {
      const { error } = await supabase
        .from('documents')
        .delete()
        .eq('collection', collection)
        .in('record_id', ids);
      if (error) throw error;
    }
    if (upserts.length) {
      const { error } = await supabase
        .from('documents')
        .upsert(upserts, { onConflict: 'collection,record_id' });
      if (error) throw error;
    }
    emitSync({ status: 'saved', count: upserts.length + deletes.reduce((n, [, ids]) => n + ids.length, 0) });
  } catch (error) {
    console.warn('[sync] write failed, will retry:', error);
    for (const row of upserts) pendingUpserts.set(`${row.collection}:${row.record_id}`, row);
    for (const [collection, ids] of deletes) {
      const set = pendingDeletes.get(collection) ?? new Set<string>();
      for (const id of ids) set.add(id);
      pendingDeletes.set(collection, set);
    }
    emitSync({
      status: 'error',
      message: 'Changes could not be saved. We will retry automatically.',
    });
    setTimeout(schedule, 15_000);
  } finally {
    flushing = false;
  }
}

/** Push every queued change to Supabase immediately and resolve once the
 *  write queue is empty. Pages use this after a button click so their spinner
 *  stays visible until the change is genuinely persisted. */
export async function flushDataNow(): Promise<boolean> {
  if (!supabase) return true;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  await flushQueues();
  // A flush may already have been in flight when we called it.
  let guard = 0;
  while (flushing && guard < 200) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    guard += 1;
  }
  return pendingUpserts.size === 0 && pendingDeletes.size === 0;
}

function handleChange(state: DataState, prev: DataState) {
  if (suppress || !supabase) return;

  const keys = mode === 'auth' ? COLLECTION_KEYS : ANON_COLLECTIONS;
  for (const key of keys) {
    const previous = (prev[key] ?? []) as unknown as Item[];
    const current = (state[key] ?? []) as unknown as Item[];
    const previousById = new Map(previous.map((item) => [recordIdFor(key, item), item]));

    for (const item of current) {
      const id = recordIdFor(key, item);
      if (!id) continue;
      if (previousById.get(id) !== item) {
        const row = toRow(key, item);
        if (row) enqueue(row);
      }
    }

    if (mode === 'auth') {
      const currentIds = new Set(current.map((item) => recordIdFor(key, item)));
      for (const item of previous) {
        const id = recordIdFor(key, item);
        if (id && !currentIds.has(id)) enqueueDelete(key, id);
      }
    }
  }

  if (mode === 'auth') {
    if (state.pointsConfig !== prev.pointsConfig) enqueue(settingsRow('pointsConfig', state.pointsConfig));
    if (state.platformSettings !== prev.platformSettings) {
      enqueue(settingsRow('platformSettings', state.platformSettings));
    }
    if (state.engagementSettings !== prev.engagementSettings) {
      enqueue(settingsRow('engagementSettings', state.engagementSettings));
    }
    if (state.paymentPublicConfig !== prev.paymentPublicConfig) {
      enqueue(settingsRow('paymentPublicConfig', state.paymentPublicConfig));
    }
    if (state.teacherAssignments !== prev.teacherAssignments) {
      enqueue(settingsRow('teacherAssignments', state.teacherAssignments));
    }
    if (state.people !== prev.people) {
      enqueue(settingsRow('people', state.people));
    }
  }
}

let unsubscribe: (() => void) | null = null;

export function startSyncWatcher() {
  if (unsubscribe || !supabase) return;
  unsubscribe = useDataStore.subscribe((state, prev) => handleChange(state, prev));
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      if (pendingUpserts.size || pendingDeletes.size) void flushQueues();
    });
  }
}

export function setSyncMode(next: 'anon' | 'auth') {
  mode = next;
  if (next === 'anon') clearPending();
}

/**
 * Replace student records with rows already written by a trusted server-side
 * RPC/action, without queueing a duplicate client upsert. Used by the
 * promotion engine, which validates and writes the progression atomically.
 */
export function applyServerStudentUpdates(updated: Array<{ id: string; data: Student }>) {
  if (updated.length === 0) return;
  const byId = new Map(updated.map((row) => [row.id, row.data]));
  suppress = true;
  try {
    useDataStore.setState((state) => ({
      students: state.students.map((student) => {
        const next = byId.get(student.id);
        return next ? { ...student, ...next } : student;
      }),
    }));
  } finally {
    suppress = false;
  }
}
