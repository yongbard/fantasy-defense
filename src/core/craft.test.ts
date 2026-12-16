import { expect, test } from 'vitest';
import { canCraft, craft, craftableNow, missing, recipeFor, recipesUsing } from './craft';
import { addUnit, moveUnit, newGame } from './state';
import { UNITS } from '../data/units';

// knight = swordsman + swordsman + spearman (A + A + B)
test('A + A + B 는 A 개체 둘이 필요', () => {
  const st = newGame(1);
  addUnit(st, 'swordsman'); addUnit(st, 'spearman');
  expect(canCraft(st, 'knight')).toBe(false);
  expect(craft(st, 'knight')).toBeNull();
  addUnit(st, 'swordsman');
  expect(canCraft(st, 'knight')).toBe(true);
});

test('재료가 칸과 보관함에 흩어져도 조합되고, 재료는 사라진다', () => {
  const st = newGame(1);
  for (let i = 0; i < 29; i++) addUnit(st, 'archer');
  addUnit(st, 'swordsman'); addUnit(st, 'swordsman'); addUnit(st, 'spearman'); // 칸 30 번째 + 보관함 둘
  const k = craft(st, 'knight')!;
  expect(k.def).toBe('knight');
  const defs = [...st.field, ...st.storage].filter(u => u).map(u => u!.def);
  expect(defs.filter(d => d === 'swordsman' || d === 'spearman')).toEqual([]);
  expect(defs.filter(d => d === 'knight').length).toBe(1);
});

test('보관함 재료를 먼저 쓴다', () => {
  const st = newGame(1);
  for (let i = 0; i < 30; i++) addUnit(st, 'swordsman'); // 칸이 검사로 가득
  addUnit(st, 'swordsman'); addUnit(st, 'spearman'); addUnit(st, 'swordsman'); // 보관함
  craft(st, 'knight');
  expect(st.field.filter(u => u?.def === 'swordsman').length).toBe(30);
});

test('전설은 목재 3 이 모자라면 안 됨, 되면 목재 -3', () => {
  const st = newGame(1);
  for (const d of recipeFor('stormking')!.mats) addUnit(st, d);
  st.wood = 2;
  expect(canCraft(st, 'stormking')).toBe(false);
  st.wood = 5;
  expect(craft(st, 'stormking')!.def).toBe('stormking');
  expect(st.wood).toBe(2);
});

test('craft 결과는 seen 에 들어간다', () => {
  const st = newGame(1);
  addUnit(st, 'archer'); addUnit(st, 'rogue');
  craft(st, 'ranger');
  expect(st.seen).toContain('ranger');
});

test('craftableNow 는 결과 등급 높은 순, recipesUsing 은 재료로 쓰이는 식', () => {
  const st = newGame(1);
  for (const d of ['archer', 'rogue', 'templar', 'dragonknight', 'paladin']) addUnit(st, d);
  st.wood = 3;
  const outs = craftableNow(st).map(r => r.out);
  expect(outs[0]).toBe('sunknight');
  expect(outs).toContain('ranger');
  expect(recipesUsing('rogue').map(r => r.out)).toContain('ranger');
  expect(recipesUsing('rogue').every(r => r.mats.includes('rogue'))).toBe(true);
});

test('missing: 가진 재료는 have true, 없는 것은 하위 재료까지 내려간다', () => {
  const st = newGame(1);
  addUnit(st, 'knight'); // paladin = knight + priest, priest = acolyte + acolyte
  addUnit(st, 'acolyte');
  const m = missing(st, 'paladin');
  expect(m.def).toBe('paladin');
  expect(m.have).toBe(false);
  const [kn, pr] = m.children;
  expect(kn).toMatchObject({ def: 'knight', have: true, children: [] });
  expect(pr.def).toBe('priest');
  expect(pr.have).toBe(false);
  expect(pr.children.map(c => [c.def, c.have])).toEqual([['acolyte', true], ['acolyte', false]]);
});

test('missing: 흔함이 없으면 잎에서 멈춘다, 이미 가진 목표는 have', () => {
  const st = newGame(1);
  expect(missing(st, 'archer')).toEqual({ def: 'archer', have: false, children: [] });
  addUnit(st, 'ranger');
  expect(missing(st, 'ranger').have).toBe(true);
  expect(UNITS.ranger).toBeDefined();
});

test('조합 재료는 보관함 → 크립 → 스토리 → 칸 순서로 가져온다', () => {
  // ranger = archer + rogue: 도적이 크립·칸에, 궁수가 스토리·칸에 있으면 크립 도적·스토리 궁수를 쓴다
  const st = newGame(1);
  addUnit(st, 'rogue'); addUnit(st, 'archer'); addUnit(st, 'rogue'); addUnit(st, 'archer');
  moveUnit(st, { at: 'field', i: 2 }, { at: 'creep', i: 0 });
  moveUnit(st, { at: 'field', i: 3 }, { at: 'story', i: 0 });
  craft(st, 'ranger');
  expect(st.creep[0]).toBeNull();
  expect(st.story[0]).toBeNull();
  expect(st.field.filter(u => u).map(u => u!.def).sort()).toEqual(['archer', 'ranger', 'rogue']);
});

test('isKnown: 히든은 도감에 있을 때만', async () => {
  const { isKnown } = await import('./craft');
  expect(isKnown('knight', new Set())).toBe(true);
  expect(isKnown('phantom', new Set())).toBe(false);
  expect(isKnown('phantom', new Set(['phantom']))).toBe(true);
});
