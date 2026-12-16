import type { GameState } from './types';
import { CREEP_SLOTS, FIELD_COLS, FIELD_ROWS, STORY_SLOTS } from '../data/layout';

export const SAVE_KEY = 'fantasy-defense-save';
export const DEX_KEY = 'fantasy-defense-dex'; // 도감: 판 밖에 남는다. 어떤 경우에도 지우지 않는다
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function saveGame(st: GameState, kv: KV): void {
  try {
    kv.setItem(SAVE_KEY, JSON.stringify({ ...st, fx: [] }));
  } catch { /* 용량 초과·사생활 모드: 저장 없이 계속 한다 */ }
}

const isObj = (x: unknown) => typeof x === 'object' && x !== null;

export function loadGame(kv: KV): GameState | null {
  try {
    const raw = kv.getItem(SAVE_KEY);
    if (!raw) return null;
    const st = JSON.parse(raw) as GameState;
    const ok = st?.v === 2
      && Array.isArray(st.field) && st.field.length === FIELD_COLS * FIELD_ROWS
      && Array.isArray(st.storage)
      && Array.isArray(st.story) && st.story.length === STORY_SLOTS
      && Array.isArray(st.creep) && st.creep.length === CREEP_SLOTS
      && isObj(st.upgrades) && isObj(st.extraWisps) && isObj(st.taskDone)
      && typeof st.rng?.s === 'number';
    if (!ok) throw new Error('old or broken save');
    return { ...st, fx: [] };
  } catch {
    clearSave(kv);
    return null;
  }
}

export function clearSave(kv: KV): void {
  try { kv.removeItem(SAVE_KEY); } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ }
}

export function loadDex(kv: KV): Set<string> {
  try {
    const v = JSON.parse(kv.getItem(DEX_KEY) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
  } catch {
    return new Set(); // 깨졌어도 지우지 않는다 (다음 addDex 가 덮어씀)
  }
}

export function addDex(kv: KV, ids: Iterable<string>): Set<string> {
  const dex = loadDex(kv);
  for (const id of ids) dex.add(id);
  try { kv.setItem(DEX_KEY, JSON.stringify([...dex])); } catch { /* 저장 못 해도 판은 계속 */ }
  return dex;
}
