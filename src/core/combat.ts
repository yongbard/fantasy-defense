import type { DmgType, UnitDef } from './types';

export interface Auras { armor: number; slow: number; atkPct: number; aspdPct: number }

// 칸에 있는 유닛의 오라 합. 같은 유닛 여러 기는 한 번만 센다
export function auras(fieldDefs: UnitDef[]): Auras {
  const a: Auras = { armor: 0, slow: 0, atkPct: 0, aspdPct: 0 };
  const seen = new Set<string>();
  for (const d of fieldDefs) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    a.armor += d.armorAura; a.slow += d.slowAura; a.atkPct += d.atkAura; a.aspdPct += d.aspdAura;
  }
  a.slow = Math.min(a.slow, 100);
  return a;
}

// 워크래프트 3 방어 공식
export function armorMult(armor: number): number {
  return armor >= 0 ? 1 - (0.06 * armor) / (1 + 0.06 * armor) : 2 - Math.pow(0.94, -armor);
}

export function mobSpeed(base: number, slow: number): number {
  return base * (1 - slow / 200);
}

export function hitDamage(base: number, type: DmgType, armor: number, mres: number): number {
  if (type === 'phys') return base * armorMult(armor);
  if (type === 'magic') return base * (1 - mres / 100);
  return base;
}
