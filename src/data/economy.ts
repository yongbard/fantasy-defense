import type { Grade } from '../core/types';

export const START = { gold: 100, wood: 0, wisps: 3 };
export const SELL_GOLD: Record<Grade, number> = { common: 0, uncommon: 20, special: 60, unique: 400, rare: 200, legend: 800 }; // 흔함은 목재로
export const COMMON_PER_WOOD = 5; // 흔함 5 기 팔면 목재 1
