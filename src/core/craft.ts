import { addUnit, removeUnit } from './state';
import type { GameState, Recipe, UnitInst } from './types';
import { GRADE_ORDER, RECIPES, UNITS } from '../data/units';

export function recipeFor(def: string): Recipe | undefined {
  return RECIPES.find(r => r.out === def);
}

export function recipesUsing(def: string): Recipe[] {
  return RECIPES.filter(r => r.mats.includes(def));
}

// 재료로 쓸 개체: 보관함 → 크립 → 스토리 → 칸(뒤 번호부터). 모자라면 null
function pickMats(st: GameState, r: Recipe): UnitInst[] | null {
  const pool = [...st.storage, ...[...st.creep, ...st.story, ...[...st.field].reverse()].filter((u): u is UnitInst => u !== null)];
  const used = new Set<number>();
  const out: UnitInst[] = [];
  for (const m of r.mats) {
    const u = pool.find(x => x.def === m && !used.has(x.uid));
    if (!u) return null;
    used.add(u.uid);
    out.push(u);
  }
  return out;
}

export function canCraft(st: GameState, out: string): boolean {
  const r = recipeFor(out);
  return !!r && st.wood >= r.wood && st.gold >= r.gold && pickMats(st, r) !== null;
}

export function craft(st: GameState, out: string): UnitInst | null {
  const r = recipeFor(out);
  if (!r || !canCraft(st, out)) return null;
  for (const u of pickMats(st, r)!) removeUnit(st, u.uid);
  st.wood -= r.wood;
  st.gold -= r.gold;
  return addUnit(st, out);
}

export function craftableNow(st: GameState): Recipe[] {
  const rank = (r: Recipe) => GRADE_ORDER.indexOf(UNITS[r.out].grade);
  return RECIPES.filter(r => canCraft(st, r.out)).sort((a, b) => rank(b) - rank(a));
}

export interface MissNode { def: string; have: boolean; children: MissNode[] }

// 목표의 재료 나무. 가진 개체는 나무 전체에서 한 번씩만 센다
export function missing(st: GameState, out: string): MissNode {
  const pool = new Map<string, number>();
  for (const u of [...st.field, ...st.storage, ...st.story, ...st.creep]) if (u) pool.set(u.def, (pool.get(u.def) ?? 0) + 1);
  const walk = (def: string): MissNode => {
    const n = pool.get(def) ?? 0;
    if (n > 0) { pool.set(def, n - 1); return { def, have: true, children: [] }; }
    return { def, have: false, children: (recipeFor(def)?.mats ?? []).map(walk) };
  };
  return walk(out);
}

// 히든은 도감(판 밖)에 있을 때만 이름·재료를 보인다
export function isKnown(def: string, dex: ReadonlySet<string>): boolean {
  return UNITS[def].grade !== 'hidden' || dex.has(def);
}
