import { expect, test } from 'vitest';
import { SAVE_KEY, clearSave, loadGame, saveGame, type KV } from './save';
import { addUnit, newGame } from './state';
import { step } from './world';

const mem = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) };
};

test('저장 → 불러오기 하면 fx 빼고 같은 상태, 이어서 step 하면 같은 결과', () => {
  const kv = mem();
  const st = newGame(3);
  addUnit(st, 'archer'); addUnit(st, 'frostqueen');
  for (let i = 0; i < 300; i++) step(st);
  st.fx = [{ k: 'alarm' }];
  saveGame(st, kv);
  const back = loadGame(kv)!;
  expect(back.fx).toEqual([]);
  expect({ ...back, fx: st.fx }).toEqual(st);
  for (let i = 0; i < 300; i++) { step(st); step(back); }
  expect(JSON.stringify({ ...back, fx: [] })).toBe(JSON.stringify({ ...st, fx: [] }));
});

test('깨진 저장은 null 이고 지워진다', () => {
  const kv = mem();
  kv.setItem(SAVE_KEY, '{abc');
  expect(loadGame(kv)).toBeNull();
  expect(kv.m.has(SAVE_KEY)).toBe(false);
});

test('v 가 다르면 null, 없으면 null', () => {
  const kv = mem();
  expect(loadGame(kv)).toBeNull();
  kv.setItem(SAVE_KEY, JSON.stringify({ ...newGame(1), v: 2 }));
  expect(loadGame(kv)).toBeNull();
});

test('setItem 이 던져도 saveGame 은 던지지 않는다, clearSave 는 지운다', () => {
  const kv = mem();
  const bad: KV = { ...kv, setItem: () => { throw new Error('quota'); } };
  expect(() => saveGame(newGame(1), bad)).not.toThrow();
  saveGame(newGame(1), kv);
  clearSave(kv);
  expect(loadGame(kv)).toBeNull();
});
