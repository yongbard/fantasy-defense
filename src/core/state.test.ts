import { expect, test } from 'vitest';
import { addUnit, moveUnit, newGame, sellUnit, unitAt } from './state';
import { SELL_GOLD } from '../data/economy';

test('칸 30 이 차면 보관함으로', () => {
  const st = newGame(1);
  for (let i = 0; i < 31; i++) addUnit(st, 'swordsman');
  expect(st.field.every(u => u !== null)).toBe(true);
  expect(st.storage.length).toBe(1);
});

test('빈 칸이 생기면 앞 칸부터 채운다', () => {
  const st = newGame(1);
  addUnit(st, 'swordsman'); addUnit(st, 'archer');
  moveUnit(st, { at: 'field', i: 0 }, { at: 'field', i: 10 });
  expect(addUnit(st, 'rogue').uid).toBe(unitAt(st, { at: 'field', i: 0 })!.uid);
});

test('칸이 가득할 때 보관함 → 칸 끌기는 자리 바꿈', () => {
  const st = newGame(1);
  for (let i = 0; i < 31; i++) addUnit(st, i === 30 ? 'archer' : 'swordsman');
  const f = unitAt(st, { at: 'field', i: 0 })!.uid, s = unitAt(st, { at: 'storage', i: 0 })!.uid;
  moveUnit(st, { at: 'storage', i: 0 }, { at: 'field', i: 0 });
  expect(unitAt(st, { at: 'field', i: 0 })!.uid).toBe(s);
  expect(unitAt(st, { at: 'storage', i: 0 })!.uid).toBe(f);
});

test('빈 칸으로 옮기면 원래 자리는 빔, 칸 → 보관함 끝으로도 옮긴다', () => {
  const st = newGame(1);
  const u = addUnit(st, 'swordsman');
  moveUnit(st, { at: 'field', i: 0 }, { at: 'field', i: 5 });
  expect(st.field[0]).toBeNull();
  expect(st.field[5]!.uid).toBe(u.uid);
  moveUnit(st, { at: 'field', i: 5 }, { at: 'storage', i: st.storage.length });
  expect(st.field[5]).toBeNull();
  expect(st.storage.map(x => x.uid)).toEqual([u.uid]);
});

test('흔함 5 기를 팔면 목재 +1, 4 기는 0', () => {
  const st = newGame(1);
  const w0 = st.wood;
  for (let i = 0; i < 5; i++) addUnit(st, 'swordsman');
  for (let i = 0; i < 4; i++) sellUnit(st, { at: 'field', i });
  expect(st.wood).toBe(w0);
  sellUnit(st, { at: 'field', i: 4 });
  expect(st.wood).toBe(w0 + 1);
  expect(st.field.every(u => u === null)).toBe(true);
});

test('희귀 팔면 SELL_GOLD.rare 골드, 보관함에서도 팔린다', () => {
  const st = newGame(1);
  for (let i = 0; i < 30; i++) addUnit(st, 'swordsman');
  addUnit(st, 'templar');
  const g = st.gold;
  sellUnit(st, { at: 'storage', i: 0 });
  expect(st.gold).toBe(g + SELL_GOLD.rare);
  expect(st.storage.length).toBe(0);
});

test('addUnit 은 seen 에 한 번만 넣는다', () => {
  const st = newGame(1);
  addUnit(st, 'swordsman'); addUnit(st, 'swordsman');
  expect(st.seen).toEqual(['swordsman']);
});

test('newGame 은 JSON 왕복해도 같다', () => {
  const s = newGame(1);
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  expect(s.round).toBe(1);
  expect(s.field.length).toBe(30);
});
