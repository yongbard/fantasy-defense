import type { GameState } from './types';

export const SAVE_KEY = 'fantasy-defense-save';
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function saveGame(st: GameState, kv: KV): void {
  try {
    kv.setItem(SAVE_KEY, JSON.stringify({ ...st, fx: [] }));
  } catch { /* 용량 초과·사생활 모드: 저장 없이 계속 한다 */ }
}

export function loadGame(kv: KV): GameState | null {
  try {
    const raw = kv.getItem(SAVE_KEY);
    if (!raw) return null;
    const st = JSON.parse(raw) as GameState;
    if (st?.v !== 1 || !Array.isArray(st.field)) throw new Error('old save');
    return { ...st, fx: [] };
  } catch {
    clearSave(kv);
    return null;
  }
}

export function clearSave(kv: KV): void {
  try { kv.removeItem(SAVE_KEY); } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ }
}
