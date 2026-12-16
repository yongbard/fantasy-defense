import { pick, rand } from './rng';
import { addUnit } from './state';
import type { ExtraWisp, Grade, GameState, UnitDef, UnitInst, UpgradeGroup, WispKind } from './types';
import { GRADUATE_WINS, HIGH_FAIL_GOLD_PER_ROUND, MONEY_GAMBLE, MONEY_GAMBLE_CD, RARE_WISP_TABLE, SUPPLY, UNIT_GAMBLE, UPGRADE, WISP_TABLE, type Tier } from '../data/economy';
import { UNITS } from '../data/units';

const ofGrade = (g: Grade) => Object.values(UNITS).filter(u => u.grade === g);

// 표에서 등급을 뽑고 그 등급 유닛 중 하나를 균등하게
function rollUnit(st: GameState, table: [Grade, number][]): UnitInst {
  const list = ofGrade(pick(st.rng, table));
  return addUnit(st, list[Math.floor(rand(st.rng) * list.length)].id);
}

export function useWisp(st: GameState): UnitInst | null {
  if (st.wisps <= 0) return null;
  st.wisps--;
  return rollUnit(st, WISP_TABLE);
}

// 종류 있는 위습. 흔함 선택은 pick 으로 흔함 하나를 고른다
export function useExtraWisp(st: GameState, kind: ExtraWisp, pick?: string): UnitInst | null {
  if (st.extraWisps[kind] <= 0) return null;
  if (kind === 'commonPick' && (!pick || UNITS[pick]?.grade !== 'common')) return null;
  st.extraWisps[kind]--;
  if (kind === 'commonPick') return addUnit(st, pick!);
  return rollUnit(st, kind === 'rare' ? RARE_WISP_TABLE : [[kind, 1]]);
}

export function giveWisp(st: GameState, kind: WispKind, n: number): void {
  if (kind === 'random') st.wisps += n;
  else st.extraWisps[kind] += n;
}

export function buySupply(st: GameState): UnitInst | null {
  if (st.gold < SUPPLY.cost) return null;
  st.gold -= SUPPLY.cost;
  return rollUnit(st, SUPPLY.table);
}

export function moneyGamble(st: GameState, tier: Tier): { win: boolean; got: number } | null {
  const g = MONEY_GAMBLE[tier];
  if (st.gold < g.cost || st.moneyCd > 0) return null;
  st.gold -= g.cost;
  st.moneyCd = MONEY_GAMBLE_CD;
  if (rand(st.rng) >= g.p) return { win: false, got: 0 };
  st.gold += g.pay;
  st.gambleWins++;
  if (st.gambleWins === GRADUATE_WINS) st.highRolls++;
  return { win: true, got: g.pay };
}

export function unitGamble(st: GameState, tier: Tier): UnitInst | null {
  const g = UNIT_GAMBLE[tier];
  if (st.wood < g.wood || (tier === 'mid' && !st.midOpen)) return null;
  st.wood -= g.wood;
  if (rand(st.rng) >= g.p) {
    st.gold += st.round * HIGH_FAIL_GOLD_PER_ROUND;
    return null;
  }
  return rollUnit(st, g.table);
}

export function useHighRoll(st: GameState): UnitInst | null {
  if (st.highRolls <= 0) return null;
  st.highRolls--;
  return rollUnit(st, UNIT_GAMBLE.high.table);
}

export function upgradeGroup(g: Grade): UpgradeGroup {
  return g === 'unique' ? 'special' : g === 'randomOnly' ? 'random' : g === 'hidden' ? 'legend' : g;
}

export function upgradeCost(group: UpgradeGroup, level: number): number {
  return UPGRADE[group].base + UPGRADE[group].step * level;
}

export function upgrade(st: GameState, group: UpgradeGroup): boolean {
  const c = upgradeCost(group, st.upgrades[group]);
  if (st.gold < c) return false;
  st.gold -= c;
  st.upgrades[group]++;
  return true;
}

export function unitAtk(st: GameState, def: UnitDef): number {
  const g = upgradeGroup(def.grade);
  return def.atk * (1 + (st.upgrades[g] * UPGRADE[g].atkPct) / 100);
}
