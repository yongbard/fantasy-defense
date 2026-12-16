// 밸런스용 단순 자동 플레이. 사람보다 서툴다고 보고 숫자를 맞춘다
import { craft, craftableNow } from '../core/craft';
import { buySupply, moneyGamble, unitGamble, upgrade, upgradeCost, upgradeGroup, useHighRoll, useWisp } from '../core/economy';
import { moveUnit, newGame, sellUnit } from '../core/state';
import type { Grade, GameState, UnitInst, UpgradeGroup } from '../core/types';
import { step } from '../core/world';
import { GRADE_ORDER, UNITS } from '../data/units';

const power = (u: UnitInst) => UNITS[u.def].atk / UNITS[u.def].interval;
const owned = (st: GameState) => [...st.field, ...st.storage].filter((u): u is UnitInst => u !== null);

export function botAct(st: GameState): void {
  while (useWisp(st));
  for (let r = craftableNow(st)[0]; r; r = craftableNow(st)[0]) craft(st, r.out);
  for (let i = 0; i < 2 && st.gold >= 150; i++) buySupply(st);
  if (st.gold >= 50) moneyGamble(st, 'low');
  while (useHighRoll(st));
  // 목재 3 은 전설 조합용으로 남긴다
  if (st.wood >= 6) unitGamble(st, 'high');
  else if (st.wood >= 5 && st.midOpen) unitGamble(st, 'mid');
  else if (st.wood >= 4) unitGamble(st, 'low');
  // 가장 많이 가진 등급 묶음을 강화 (골드 300 은 남김)
  const count = new Map<UpgradeGroup, number>();
  for (const u of owned(st)) { const g = upgradeGroup(UNITS[u.def].grade); count.set(g, (count.get(g) ?? 0) + 1); }
  const top = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) while (st.gold - upgradeCost(top, st.upgrades[top]) >= 300 && upgrade(st, top));
  // 칸: 빈 칸을 채우고, 보관함에 더 센 유닛이 있으면 가장 약한 칸 유닛과 바꾼다
  for (;;) {
    if (st.storage.length === 0) break;
    const si = st.storage.reduce((b, u, i) => (power(u) > power(st.storage[b]) ? i : b), 0);
    const empty = st.field.indexOf(null);
    if (empty >= 0) { moveUnit(st, { at: 'storage', i: si }, { at: 'field', i: empty }); continue; }
    const fi = st.field.reduce((b, u, i) => (power(u!) < power(st.field[b]!) ? i : b), 0);
    if (power(st.field[fi]!) >= power(st.storage[si])) break;
    moveUnit(st, { at: 'storage', i: si }, { at: 'field', i: fi });
  }
  // 흔함이 15 기를 넘으면 보관함 쪽부터 판다
  let commons = owned(st).filter(u => UNITS[u.def].grade === 'common').length;
  for (let i = st.storage.length - 1; i >= 0 && commons > 15; i--) {
    if (UNITS[st.storage[i].def].grade === 'common') { sellUnit(st, { at: 'storage', i }); commons--; }
  }
}

export interface SimRow { round: number; mobs: number; gold: number; wood: number; best: Grade; legends: number }

export function runGame(seed: number): { round: number; result: 'won' | 'lost'; lostBy: string | null; rows: SimRow[] } {
  const st = newGame(seed);
  const rows: SimRow[] = [];
  let lastRound = 0;
  for (let t = 0; t < 400000 && st.phase !== 'won' && st.phase !== 'lost'; t++) {
    if (t % 20 === 0) botAct(st);
    step(st);
    st.fx = [];
    if (st.round !== lastRound) {
      lastRound = st.round;
      const us = owned(st);
      rows.push({
        round: st.round, mobs: st.mobs.length, gold: Math.round(st.gold), wood: st.wood,
        best: us.reduce<Grade>((b, u) => (GRADE_ORDER.indexOf(UNITS[u.def].grade) > GRADE_ORDER.indexOf(b) ? UNITS[u.def].grade : b), 'common'),
        legends: us.filter(u => UNITS[u.def].grade === 'legend').length,
      });
    }
  }
  return { round: st.round, result: st.phase === 'won' ? 'won' : 'lost', lostBy: st.lostBy, rows };
}
