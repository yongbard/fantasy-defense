export const ROUND_SEC = 30, MOBS_PER_ROUND = 20, SPAWN_GAP = 0.5, LINE_LIMIT = 100, LINE_ALARM = 90;
export const BOSS_SEC = 90, LAST_ROUND = 40, BONUS_ROUND = 39;

export function isBossRound(r: number): boolean {
  return r % 10 === 0;
}

export function mobSpec(r: number) {
  return { hp: Math.round(70 * Math.pow(1.233, r - 1)), armor: Math.floor(r / 4), mres: Math.min(40, r), speed: 80, gold: 3 + Math.floor(r / 3) };
}

export function bossSpec(r: number) {
  return { hp: mobSpec(r).hp * 3.2, armor: Math.floor(r / 3), mres: Math.min(50, r), speed: 60, gold: 20 * r, wood: 5, stunResist: 0.5 };
}
