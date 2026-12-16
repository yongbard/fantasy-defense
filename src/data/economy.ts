import type { Grade, UpgradeGroup } from '../core/types';

export const START = { gold: 100, wood: 2, wisps: 3 };
export const SELL_GOLD: Record<Grade, number> = { common: 0, uncommon: 20, special: 60, unique: 400, rare: 200, randomOnly: 500, legend: 800, hidden: 1000 }; // 흔함은 목재로
export const COMMON_PER_WOOD = 5; // 흔함 5 기 팔면 목재 1

export type Tier = 'low' | 'mid' | 'high';
export const SUPPLY = { cost: 100, table: [['common', 80], ['uncommon', 20]] as [Grade, number][] };
export const WISP_TABLE: [Grade, number][] = [['common', 70], ['uncommon', 25], ['special', 5], ['randomOnly', 0.5]]; // 랜덤 위습
export const RARE_WISP_TABLE: [Grade, number][] = [['rare', 99], ['unique', 1]];
export const MONEY_GAMBLE: Record<Tier, { cost: number; p: number; pay: number }> = {
  low: { cost: 10, p: 0.5, pay: 25 },
  mid: { cost: 100, p: 0.45, pay: 250 },
  high: { cost: 500, p: 0.4, pay: 1400 },
};
export const GRADUATE_WINS = 10; // 돈 도박 누적 성공 → 고급 유닛 생성 1회
export const MONEY_GAMBLE_CD = 2; // 돈 도박은 판 시간 2초에 한 번 (원랜디의 "카운트"), 일시정지 중엔 안 찬다
export const UNIT_GAMBLE: Record<Tier, { wood: number; table: [Grade, number][]; p: number }> = {
  low: { wood: 1, table: [['common', 70], ['uncommon', 30]], p: 1 },
  mid: { wood: 2, table: [['special', 78], ['rare', 20], ['randomOnly', 2]], p: 1 }, // 10라운드 보스 뒤
  high: { wood: 3, table: [['rare', 97], ['unique', 1], ['randomOnly', 2]], p: 0.7 },
};
export const HIGH_FAIL_GOLD_PER_ROUND = 75; // 고급 실패 = round × 75 골드
export const UPGRADE: Record<UpgradeGroup, { base: number; step: number; atkPct: number }> = {
  common: { base: 50, step: 50, atkPct: 10 },
  uncommon: { base: 100, step: 100, atkPct: 10 },
  special: { base: 200, step: 150, atkPct: 10 },
  rare: { base: 400, step: 300, atkPct: 10 },
  random: { base: 600, step: 400, atkPct: 10 },
  legend: { base: 800, step: 600, atkPct: 10 },
};
