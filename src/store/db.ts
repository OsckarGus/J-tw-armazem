import { openDB, type IDBPDatabase } from 'idb';
import type { GameState } from '../types';

const DB_NAME = 'jarvis-tower';
const STORE = 'saves';
const KEY = 'main';

let dbPromise: Promise<IDBPDatabase> | null = null;

function db() {
  dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(d) {
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
    },
  });
  return dbPromise;
}

export async function loadSave(): Promise<Partial<GameState> | null> {
  return ((await (await db()).get(STORE, KEY)) as Partial<GameState> | undefined) ?? null;
}

export async function writeSave(state: GameState): Promise<void> {
  await (await db()).put(STORE, state, KEY);
}

export async function clearSave(): Promise<void> {
  await (await db()).delete(STORE, KEY);
}

export function downloadJson(state: GameState) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  a.href = url;
  a.download = `jarvis-tower-save-${stamp}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
