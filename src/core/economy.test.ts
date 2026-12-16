import { expect, test } from 'vitest';
import { buySupply, moneyGamble, unitAtk, unitGamble, upgrade, upgradeCost, upgradeGroup, useHighRoll, useWisp } from './economy';
import { newGame } from './state';
import { GRADUATE_WINS, HIGH_FAIL_GOLD_PER_ROUND, SUPPLY, UNIT_GAMBLE } from '../data/economy';
import { UNITS } from '../data/units';

test('위습 없으면 null, 있으면 하나 줄고 유닛', () => {
  const st = newGame(1);
  st.wisps = 1;
  expect(useWisp(st)).not.toBeNull();
  expect(st.wisps).toBe(0);
  expect(useWisp(st)).toBeNull();
  expect(st.field.filter(u => u).length).toBe(1);
});

test('물품 지원은 100 골드, 모자라면 null 이고 골드 그대로', () => {
  const st = newGame(1);
  st.gold = 150;
  const u = buySupply(st)!;
  expect(['common', 'uncommon']).toContain(UNITS[u.def].grade);
  expect(st.gold).toBe(150 - SUPPLY.cost);
  expect(buySupply(st)).toBeNull();
  expect(st.gold).toBe(50);
});

test('중급 유닛 도박은 midOpen 전에는 null 이고 목재를 안 씀', () => {
  const st = newGame(1);
  st.wood = 10;
  expect(unitGamble(st, 'mid')).toBeNull();
  expect(st.wood).toBe(10);
  st.midOpen = true;
  const u = unitGamble(st, 'mid')!;
  expect(['special', 'rare']).toContain(UNITS[u.def].grade);
  expect(st.wood).toBe(10 - UNIT_GAMBLE.mid.wood);
});

test('목재가 모자라면 유닛 도박은 null', () => {
  const st = newGame(1);
  st.wood = 0;
  expect(unitGamble(st, 'low')).toBeNull();
});

test('고급 유닛 도박 실패는 round × 75 골드', () => {
  let failed = false;
  for (let seed = 1; seed < 200 && !failed; seed++) {
    const st = newGame(seed);
    st.wood = 3; st.round = 12; st.gold = 0;
    if (unitGamble(st, 'high') === null) {
      failed = true;
      expect(st.gold).toBe(12 * HIGH_FAIL_GOLD_PER_ROUND);
      expect(st.wood).toBe(0);
      expect(st.field.every(u => u === null)).toBe(true);
    }
  }
  expect(failed).toBe(true);
});

test('고급 성공 1만 번 중 특수함 비율 0.5~1.5%', () => {
  const st = newGame(3);
  let ok = 0, uq = 0;
  for (let i = 0; i < 20000 && ok < 10000; i++) {
    st.wood = 3;
    const u = unitGamble(st, 'high');
    st.field.fill(null); st.storage = [];
    if (!u) continue;
    ok++;
    if (UNITS[u.def].grade === 'unique') uq++;
  }
  expect(ok).toBe(10000);
  expect(uq / ok).toBeGreaterThan(0.005);
  expect(uq / ok).toBeLessThan(0.015);
});

test('돈 도박: 돈 모자라면 null, 10 번째 성공에 highRolls 1, 11 번째엔 그대로', () => {
  const st = newGame(5);
  st.gold = 0;
  expect(moneyGamble(st, 'low')).toBeNull();
  st.gold = 1e9;
  let wins = 0;
  while (wins < GRADUATE_WINS) {
    st.moneyCd = 0; // 쿨타임은 아래 시험에서 따로 본다
    const r = moneyGamble(st, 'low')!;
    if (r.win) wins++;
    expect(st.highRolls).toBe(wins >= GRADUATE_WINS ? 1 : 0);
  }
  while ((st.moneyCd = 0, !moneyGamble(st, 'low')!.win));
  expect(st.highRolls).toBe(1);
  const u = useHighRoll(st)!;
  expect(['rare', 'unique']).toContain(UNITS[u.def].grade);
  expect(st.highRolls).toBe(0);
  expect(useHighRoll(st)).toBeNull();
});

test('돈 도박 이기면 pay 를 받는다', () => {
  const st = newGame(9);
  st.gold = 1000;
  for (let i = 0; i < 20; i++) {
    const before = st.gold;
    st.moneyCd = 0;
    const r = moneyGamble(st, 'mid')!;
    expect(st.gold).toBe(before - 100 + (r.win ? r.got : 0));
  }
});

test('강화하면 비용이 빠지고 unitAtk 가 오른다, 특수함은 special 묶음', () => {
  const st = newGame(1);
  expect(upgradeGroup('unique')).toBe('special');
  const cost = upgradeCost('special', 0);
  st.gold = cost - 1;
  expect(upgrade(st, 'special')).toBe(false);
  st.gold = cost;
  const before = unitAtk(st, UNITS.wanderer);
  expect(upgrade(st, 'special')).toBe(true);
  expect(st.gold).toBe(0);
  expect(unitAtk(st, UNITS.wanderer)).toBeGreaterThan(before);
  expect(upgradeCost('special', 1)).toBeGreaterThan(cost);
});

test('돈 도박은 판 시간 쿨타임이 있다: 바로 다시 못 하고, 틱이 지나면 된다', async () => {
  const { step } = await import('./world');
  const { MONEY_GAMBLE_CD } = await import('../data/economy');
  const st = newGame(4);
  st.gold = 1000;
  expect(moneyGamble(st, 'low')).not.toBeNull();
  const g = st.gold;
  expect(moneyGamble(st, 'high')).toBeNull();
  expect(st.gold).toBe(g);
  for (let i = 0; i < Math.round(MONEY_GAMBLE_CD / 0.05); i++) step(st);
  expect(moneyGamble(st, 'low')).not.toBeNull();
});

test('강화 묶음: hidden 은 legend, randomOnly 는 random', () => {
  expect(upgradeGroup('hidden')).toBe('legend');
  expect(upgradeGroup('randomOnly')).toBe('random');
});

test('흔함 선택 위습은 고른 흔함을 준다, 흔함이 아니면 null 이고 개수 그대로', async () => {
  const { useExtraWisp } = await import('./economy');
  const st = newGame(1);
  st.extraWisps.commonPick = 1;
  expect(useExtraWisp(st, 'commonPick', 'knight')).toBeNull();
  expect(useExtraWisp(st, 'commonPick')).toBeNull();
  expect(st.extraWisps.commonPick).toBe(1);
  expect(useExtraWisp(st, 'commonPick', 'archer')!.def).toBe('archer');
  expect(st.extraWisps.commonPick).toBe(0);
});

test('전설 위습은 전설, 개수 없으면 null', async () => {
  const { useExtraWisp } = await import('./economy');
  const st = newGame(2);
  expect(useExtraWisp(st, 'legend')).toBeNull();
  st.extraWisps.legend = 2;
  for (let i = 0; i < 2; i++) expect(UNITS[useExtraWisp(st, 'legend')!.def].grade).toBe('legend');
  expect(useExtraWisp(st, 'legend')).toBeNull();
});

test('랜덤 위습 20만 번 중 랜덤전용 0.3 ~ 0.7%', () => {
  const st = newGame(6);
  let n = 0;
  for (let i = 0; i < 200000; i++) {
    st.wisps = 1;
    const u = useWisp(st)!;
    if (UNITS[u.def].grade === 'randomOnly') n++;
    st.field.fill(null); st.storage = [];
  }
  expect(n / 200000).toBeGreaterThan(0.003);
  expect(n / 200000).toBeLessThan(0.007);
});

test('giveWisp random 은 wisps 를, 나머지는 extraWisps 를 늘린다', async () => {
  const { giveWisp } = await import('./economy');
  const st = newGame(1);
  const w = st.wisps;
  giveWisp(st, 'random', 2);
  giveWisp(st, 'rare', 1);
  expect(st.wisps).toBe(w + 2);
  expect(st.extraWisps.rare).toBe(1);
});
