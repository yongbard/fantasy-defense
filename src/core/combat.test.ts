import { expect, test } from 'vitest';
import { armorMult, auras, hitDamage, mobSpeed } from './combat';
import type { UnitDef } from './types';

const def = (id: string, more: Partial<UnitDef>): UnitDef => ({
  id, name: id, grade: 'legend', glyph: 'x', atk: 1, interval: 1, range: 1, dmg: 'phys', splash: 0,
  armorAura: 0, slowAura: 0, atkAura: 0, aspdAura: 0, skills: [], tags: [], ...more,
});

test('방어 0 은 배율 1, 10 은 0.625, -10 은 약 1.461', () => {
  expect(armorMult(0)).toBe(1);
  expect(armorMult(10)).toBeCloseTo(0.625, 3);
  expect(armorMult(-10)).toBeCloseTo(1.461, 3);
});

test('같은 유닛 두 기의 오라는 한 번만, 다른 유닛은 더한다', () => {
  const a = def('a', { armorAura: 20, atkAura: 10 }), b = def('b', { armorAura: 5, aspdAura: 7 });
  expect(auras([a, a])).toEqual({ armor: 20, slow: 0, atkPct: 10, aspdPct: 0 });
  expect(auras([a, a, b]).armor).toBe(25);
  expect(auras([a, b]).aspdPct).toBe(7);
});

test('이감은 100 까지만', () => {
  expect(auras([def('a', { slowAura: 60 }), def('b', { slowAura: 70 })]).slow).toBe(100);
  expect(mobSpeed(100, 100)).toBe(50);
  expect(mobSpeed(100, 0)).toBe(100);
});

test('마법은 마저 %, 폭발은 방어 무시, 물리는 방어 배율', () => {
  expect(hitDamage(100, 'magic', 50, 20)).toBe(80);
  expect(hitDamage(100, 'blast', 50, 20)).toBe(100);
  expect(hitDamage(100, 'phys', 10, 90)).toBeCloseTo(62.5, 3);
});
