import { expect, test } from 'vitest';
import { GRADE_ORDER, RECIPES, UNITS } from './units';
import type { Grade, UnitDef } from '../core/types';

const all = Object.values(UNITS);
const rank = (g: Grade) => GRADE_ORDER.indexOf(g);
const byGrade = (g: Grade) => all.filter(u => u.grade === g);

test('등급별 수', () => {
  const want: Record<Grade, number> = { common: 9, uncommon: 10, special: 14, unique: 4, rare: 16, randomOnly: 6, legend: 14, hidden: 8 };
  for (const g of GRADE_ORDER) expect(byGrade(g).length, g).toBe(want[g]);
});

test('흔함·특수함 빼고 조합식이 정확히 하나', () => {
  for (const u of all) {
    const n = RECIPES.filter(r => r.out === u.id).length;
    expect(n, u.id).toBe(u.grade === 'common' || u.grade === 'unique' || u.grade === 'randomOnly' ? 0 : 1);
  }
});

test('재료는 있는 유닛이고 결과보다 낮은 등급, 2~4개', () => {
  for (const r of RECIPES) {
    expect(UNITS[r.out], r.out).toBeDefined();
    expect(r.mats.length, r.out).toBeGreaterThanOrEqual(2);
    expect(r.mats.length, r.out).toBeLessThanOrEqual(4);
    for (const m of r.mats) {
      expect(UNITS[m], `${r.out} ← ${m}`).toBeDefined();
      expect(rank(UNITS[m].grade), `${r.out} ← ${m}`).toBeLessThan(rank(UNITS[r.out].grade));
    }
  }
});

test('전설 조합식은 목재 3, 나머지는 0', () => {
  for (const r of RECIPES) expect(r.wood, r.out).toBe(UNITS[r.out].grade === 'legend' ? 3 : 0);
});

test('같은 재료가 두 번 드는 안흔함 식이 있다', () => {
  expect(RECIPES.some(r => UNITS[r.out].grade === 'uncommon' && new Set(r.mats).size < r.mats.length)).toBe(true);
});

test('흔함에서 모든 유닛까지 이어진다 (특수함은 재료로만)', () => {
  const made = new Set(byGrade('common').map(u => u.id).concat(byGrade('unique').map(u => u.id), byGrade('randomOnly').map(u => u.id)));
  let grew = true;
  while (grew) {
    grew = false;
    for (const r of RECIPES) if (!made.has(r.out) && r.mats.every(m => made.has(m))) { made.add(r.out); grew = true; }
  }
  expect(all.filter(u => !made.has(u.id)).map(u => u.id)).toEqual([]);
  for (const u of byGrade('unique')) expect(RECIPES.some(r => r.mats.includes(u.id)), u.id).toBe(true);
});

test('전설 방깎 오라 합 >= 140, 이감 오라 합 >= 70, 스턴 4종 이상, bossPct 2종 이상', () => {
  const L = byGrade('legend');
  expect(L.reduce((a, u) => a + u.armorAura, 0)).toBeGreaterThanOrEqual(140);
  expect(L.reduce((a, u) => a + u.slowAura, 0)).toBeGreaterThanOrEqual(70);
  const has = (u: UnitDef, k: string) => u.skills.some(s => s.effect.kind === k);
  expect(L.filter(u => has(u, 'stun')).length).toBeGreaterThanOrEqual(4);
  expect(L.filter(u => has(u, 'bossPct')).length).toBeGreaterThanOrEqual(2);
});

test('희귀 오라는 작다 (방깎 <= 10, 이감 <= 15)', () => {
  for (const u of byGrade('rare')) {
    expect(u.armorAura, u.id).toBeLessThanOrEqual(10);
    expect(u.slowAura, u.id).toBeLessThanOrEqual(15);
  }
});

test('흔함~특별은 오라·스턴이 없다', () => {
  for (const u of all.filter(u => rank(u.grade) <= rank('special'))) {
    expect(u.armorAura + u.slowAura + u.atkAura + u.aspdAura, u.id).toBe(0);
    expect(u.skills.some(s => s.effect.kind === 'stun'), u.id).toBe(false);
  }
});

test('공격 종류가 섞여 있다', () => {
  for (const d of ['phys', 'magic', 'blast'] as const) expect(all.some(u => u.dmg === d), d).toBe(true);
});

test('id 와 이름이 겹치지 않는다, id 는 키와 같다', () => {
  expect(new Set(all.map(u => u.name)).size).toBe(all.length);
  for (const [k, u] of Object.entries(UNITS)) expect(u.id).toBe(k);
  expect(all.every(u => [...u.glyph].length === 1)).toBe(true);
});

test('히든 재료는 special·rare·randomOnly 만, 목재 0', () => {
  for (const r of RECIPES.filter(r => UNITS[r.out].grade === 'hidden')) {
    expect(r.wood, r.out).toBe(0);
    for (const m of r.mats) expect(['special', 'rare', 'randomOnly'], `${r.out} ← ${m}`).toContain(UNITS[m].grade);
  }
});

test('랜덤전용 재료가 든 히든 식은 1~2개, 식마다 랜덤전용은 하나', () => {
  const rs = RECIPES.filter(r => UNITS[r.out].grade === 'hidden' && r.mats.some(m => UNITS[m].grade === 'randomOnly'));
  expect(rs.length).toBeGreaterThanOrEqual(1);
  expect(rs.length).toBeLessThanOrEqual(2);
  for (const r of rs) expect(r.mats.filter(m => UNITS[m].grade === 'randomOnly').length, r.out).toBe(1);
});

test('fly/blink 표시: 흔함 하나 이상, 안흔함 하나 이상, 전체 6~10', () => {
  const tagged = all.filter(u => u.tags.length > 0);
  expect(tagged.some(u => u.grade === 'common')).toBe(true);
  expect(tagged.some(u => u.grade === 'uncommon')).toBe(true);
  expect(tagged.length).toBeGreaterThanOrEqual(6);
  expect(tagged.length).toBeLessThanOrEqual(10);
  for (const u of tagged) for (const t of u.tags) expect(['fly', 'blink']).toContain(t);
});
