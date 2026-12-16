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
  kv.setItem(SAVE_KEY, JSON.stringify({ ...newGame(1), v: 3 }));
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

test('v1 저장은 null 이고 지워진다', () => {
  const kv = mem();
  kv.setItem(SAVE_KEY, JSON.stringify({ ...newGame(1), v: 1 }));
  expect(loadGame(kv)).toBeNull();
  expect(kv.m.has(SAVE_KEY)).toBe(false);
});

test('story 가 빠진 v2 저장은 null', () => {
  const kv = mem();
  const st = newGame(1) as unknown as Record<string, unknown>;
  delete st.story;
  kv.setItem(SAVE_KEY, JSON.stringify(st));
  expect(loadGame(kv)).toBeNull();
});

test('도감은 저장을 지워도 남고, 새 판을 시작해도 남는다', async () => {
  const { addDex, loadDex } = await import('./save');
  const kv = mem();
  addDex(kv, ['phantom', 'knight']);
  saveGame(newGame(1), kv);
  clearSave(kv);
  expect(loadDex(kv)).toEqual(new Set(['phantom', 'knight']));
  addDex(kv, ['knight', 'moonsage']);
  expect(loadDex(kv)).toEqual(new Set(['phantom', 'knight', 'moonsage']));
});

test('도감이 깨졌으면 빈 집합이고 지우지 않는다', async () => {
  const { DEX_KEY, loadDex } = await import('./save');
  const kv = mem();
  kv.setItem(DEX_KEY, '{bad');
  expect(loadDex(kv)).toEqual(new Set());
  expect(kv.m.get(DEX_KEY)).toBe('{bad');
});
