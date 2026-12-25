"use client";

import { useSyncExternalStore } from "react";

/** Where the reader stopped, kept only in this browser. */
export type Saved = {
  /** "horio" or "gerlee-buu-untraa/dulaan-deel" */
  id: string;
  title: string;
  /** "4-р бүлэг", empty for the short stories. */
  where: string;
  chapter: number;
  /** Paragraph index inside the chapter. */
  block: number;
  /** 0..1 of the whole story */
  p: number;
  at: number;
};

type Store = { last?: string; items: Record<string, Saved>; done: string[] };

const KEY = "midnight-library";
const EMPTY: Store = { items: {}, done: [] };
let memory: Store | null = null;
const listeners = new Set<() => void>();

function read(): Store {
  if (memory) return memory;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Store | null;
    memory = raw && raw.items && Array.isArray(raw.done) ? raw : EMPTY;
  } catch {
    memory = EMPTY;
  }
  return memory;
}

function write(next: Store) {
  memory = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private window: the position simply is not kept */
  }
  listeners.forEach((f) => f());
}

export function save(item: Saved) {
  const s = read();
  write({ ...s, last: item.id, items: { ...s.items, [item.id]: item } });
}

export function finish(id: string) {
  const s = read();
  const items = { ...s.items };
  delete items[id];
  write({ last: s.last === id ? undefined : s.last, items, done: s.done.includes(id) ? s.done : [...s.done, id] });
}

export function savedFor(id: string): Saved | undefined {
  return read().items[id];
}

function subscribe(f: () => void) {
  listeners.add(f);
  const other = (e: StorageEvent) => {
    if (e.key === KEY) {
      memory = null;
      f();
    }
  };
  window.addEventListener("storage", other);
  return () => {
    listeners.delete(f);
    window.removeEventListener("storage", other);
  };
}

export function useProgress(): Store {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
