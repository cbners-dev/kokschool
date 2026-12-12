import { useCallback, useEffect, useState } from 'react';

/**
 * Read receipts for the notification bell.
 *
 * The feed itself is derived from portal data on every render, so the only
 * thing that needs remembering is which notification ids the signed-in user
 * has already seen. Receipts live in `localStorage`, scoped by user id, so a
 * teacher and a parent on the same device keep separate feeds. This is
 * intentionally client-side: notifications are a convenience, never a record
 * the school depends on.
 */

const STORAGE_KEY = 'kok.notifications.read.v1';
const MAX_IDS = 400;
const EVENT = 'kok:notifications';

type ReadMap = Record<string, string[]>;

function readMap(): ReadMap {
  if (typeof window === 'undefined') return {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const map: ReadMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        map[key] = value.filter((id): id is string => typeof id === 'string');
      }
    }
    return map;
  } catch {
    return {};
  }
}

function writeMap(map: ReadMap) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Private mode or a full quota: the feed still works, just without memory.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useNotificationReads(userKey: string | undefined) {
  const key = userKey ?? 'guest';
  const [readIds, setReadIds] = useState<string[]>(() => readMap()[key] ?? []);

  useEffect(() => {
    setReadIds(readMap()[key] ?? []);
    const reload = () => setReadIds(readMap()[key] ?? []);
    window.addEventListener(EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, [key]);

  const markRead = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const map = readMap();
      const next = new Set(map[key] ?? []);
      for (const id of ids) next.add(id);
      map[key] = Array.from(next).slice(-MAX_IDS);
      writeMap(map);
      setReadIds(map[key]);
    },
    [key],
  );

  const markAllRead = useCallback((ids: string[]) => markRead(ids), [markRead]);

  return { readIds, markRead, markAllRead };
}
