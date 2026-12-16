import { makeRng } from './rng';
import type { GameState, Loc, UnitInst } from './types';
import { FIELD_COLS, FIELD_ROWS } from '../data/layout';
import { COMMON_PER_WOOD, SELL_GOLD, START } from '../data/economy';
import { MOBS_PER_ROUND } from '../data/waves';
import { UNITS } from '../data/units';

export function newGame(seed: number): GameState {
  return {
    v: 1, seed, rng: makeRng(seed),
    round: 1, roundT: 0, phase: 'wave', lostBy: null,
    bossT: 0, spawnLeft: MOBS_PER_ROUND, spawnT: 0,
    gold: START.gold, wood: START.wood, commonSold: 0, wisps: START.wisps,
    field: new Array(FIELD_COLS * FIELD_ROWS).fill(null), storage: [], mobs: [], nextId: 1,
    upgrades: { common: 0, uncommon: 0, special: 0, rare: 0, random: 0, legend: 0 },
    gambleWins: 0, highRolls: 0, midOpen: false, moneyCd: 0,
    seen: [], fx: [],
  };
}

export function addUnit(st: GameState, def: string): UnitInst {
  const u: UnitInst = { uid: st.nextId++, def, cd: 0, mana: 0 };
  const i = st.field.indexOf(null);
  if (i >= 0) st.field[i] = u;
  else st.storage.push(u);
  if (!st.seen.includes(def)) st.seen.push(def);
  return u;
}

export function unitAt(st: GameState, loc: Loc): UnitInst | null {
  return (loc.at === 'field' ? st.field[loc.i] : st.storage[loc.i]) ?? null;
}

function put(st: GameState, loc: Loc, u: UnitInst | null) {
  if (loc.at === 'field') st.field[loc.i] = u;
  else if (u) st.storage[loc.i] = u;
  else st.storage.splice(loc.i, 1);
}

// 빈 곳이면 옮기고, 차 있으면 자리를 바꾼다. 보관함 끝(길이 번호)으로 옮기면 뒤에 붙는다
export function moveUnit(st: GameState, from: Loc, to: Loc): void {
  const a = unitAt(st, from);
  if (!a || (from.at === to.at && from.i === to.i)) return;
  const b = unitAt(st, to);
  if (from.at === 'storage' && !b) {
    put(st, to, a);
    put(st, from, null);
    return;
  }
  put(st, from, b);
  put(st, to, a);
}

export function removeUnit(st: GameState, uid: number): void {
  const i = st.field.findIndex(u => u?.uid === uid);
  if (i >= 0) { st.field[i] = null; return; }
  const j = st.storage.findIndex(u => u.uid === uid);
  if (j >= 0) st.storage.splice(j, 1);
}

export function sellUnit(st: GameState, loc: Loc): void {
  const u = unitAt(st, loc);
  if (!u) return;
  const g = UNITS[u.def].grade;
  if (g === 'common') {
    st.commonSold++;
    if (st.commonSold % COMMON_PER_WOOD === 0) st.wood++;
  } else st.gold += SELL_GOLD[g];
  removeUnit(st, u.uid);
}
