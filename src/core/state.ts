import { makeRng } from './rng';
import type { GameState, Loc, UnitInst } from './types';
import { CREEP_SLOTS, FIELD_COLS, FIELD_ROWS, STORY_SLOTS } from '../data/layout';
import { COMMON_PER_WOOD, SELL_GOLD, START } from '../data/economy';
import { MOBS_PER_ROUND } from '../data/waves';
import { CREEP, STORIES } from '../data/stories';
import { UNITS } from '../data/units';

export function newGame(seed: number): GameState {
  return {
    v: 1, seed, rng: makeRng(seed),
    round: 1, roundT: 0, phase: 'wave', lostBy: null,
    bossT: 0, spawnLeft: MOBS_PER_ROUND, spawnT: 0,
    gold: START.gold, wood: START.wood, commonSold: 0, wisps: START.wisps,
    extraWisps: { commonPick: 0, uncommon: 0, special: 0, rare: 0, legend: 0 },
    storyIdx: 0, storyHp: STORIES[0].hp, storyChoice: false,
    creepTier: 0, creepKills: 0, creepHp: CREEP.tiers[0].hp, creepWait: 0,
    taskDone: {}, activeTask: null, noWispRounds: 0, searchCd: 0,
    field: new Array(FIELD_COLS * FIELD_ROWS).fill(null), storage: [], mobs: [], nextId: 1,
    story: new Array(STORY_SLOTS).fill(null), creep: new Array(CREEP_SLOTS).fill(null),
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

// 칸 수가 정해진 자리 (보관함 빼고)
const slots = (st: GameState, at: 'field' | 'story' | 'creep') => st[at];

export function unitAt(st: GameState, loc: Loc): UnitInst | null {
  return (loc.at === 'storage' ? st.storage[loc.i] : slots(st, loc.at)[loc.i]) ?? null;
}

// 크립 칸은 날기·순간이동 표시가 있는 유닛만
export function canStand(def: string, loc: Loc): boolean {
  return loc.at !== 'creep' || UNITS[def].tags.length > 0;
}

function put(st: GameState, loc: Loc, u: UnitInst | null) {
  if (loc.at !== 'storage') slots(st, loc.at)[loc.i] = u;
  else if (u) st.storage[loc.i] = u;
  else st.storage.splice(loc.i, 1);
}

// 빈 곳이면 옮기고, 차 있으면 자리를 바꾼다. 보관함 끝(길이 번호)으로 옮기면 뒤에 붙는다
// 옮긴 뒤 두 유닛이 모두 설 수 있는 자리일 때만 옮긴다
export function moveUnit(st: GameState, from: Loc, to: Loc): void {
  const a = unitAt(st, from);
  if (!a || (from.at === to.at && from.i === to.i)) return;
  const b = unitAt(st, to);
  if (!canStand(a.def, to) || (b && !canStand(b.def, from))) return;
  if (from.at === 'storage' && !b) {
    put(st, to, a);
    put(st, from, null);
    return;
  }
  put(st, from, b);
  put(st, to, a);
}

export function removeUnit(st: GameState, uid: number): void {
  for (const at of ['field', 'story', 'creep'] as const) {
    const i = slots(st, at).findIndex(u => u?.uid === uid);
    if (i >= 0) { slots(st, at)[i] = null; return; }
  }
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
