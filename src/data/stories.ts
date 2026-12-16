import type { Reward } from '../core/types';
import { mobSpec } from './waves';

export interface StoryDef { name: string; hp: number; armor: number; mres: number; bonusRound: number; rewards: Reward[] }

// 건물 체력 = 보너스 기한 라운드 몹 체력 × 배수. 10번부터는 원랜디처럼 확 커진다
const HP_K = 18, BIG_K = 36;
const pickC: Reward = { k: 'wisp', w: 'commonPick', n: 1 };
const def = (name: string, i: number, bonusRound: number, rewards: Reward[]): StoryDef => ({
  name, bonusRound, rewards,
  hp: Math.round(mobSpec(bonusRound).hp * (i >= 9 ? BIG_K : HP_K)),
  armor: Math.floor(i * 1.5), mres: i * 3,
});

export const STORIES: StoryDef[] = [
  def('고블린 동굴', 0, 7, [{ k: 'wisp', w: 'random', n: 1 }, { k: 'gold', n: 100 }]),
  def('늑대 숲', 1, 10, [{ k: 'gold', n: 200 }, { k: 'wood', n: 1 }]),
  def('폐허 마을', 2, 13, [{ k: 'wood', n: 2 }]),
  def('모래 왕국', 3, 16, [{ k: 'wisp', w: 'uncommon', n: 2 }]),
  def('거미 굴', 4, 19, [{ k: 'highRoll', n: 1 }]),
  def('늪지 요새', 5, 22, [pickC, { k: 'wood', n: 2 }]),
  def('얼음 협곡', 6, 25, [{ k: 'wisp', w: 'special', n: 1 }, pickC]),
  def('해적 항구', 7, 28, [{ k: 'units', grade: 'rare', n: 2 }, pickC]),
  def('어둠의 숲', 8, 31, [{ k: 'units', grade: 'rare', n: 3 }, pickC]),
  def('용의 둥지', 9, 34, [{ k: 'choice' }, pickC]),
  def('거인의 성', 10, 38, [{ k: 'wood', n: 5 }, pickC]),
  def('마녀의 탑', 11, 40, [{ k: 'wisp', w: 'legend', n: 1 }, pickC]),
  def('마왕성 외곽', 12, 40, [{ k: 'wisp', w: 'legend', n: 2 }, pickC]),
];

// 10번 고르기: 0 = 금 3000 + 목재 6, 1 = 전설 위습 1
export const STORY_CHOICE: Reward[][] = [
  [{ k: 'gold', n: 3000 }, { k: 'wood', n: 6 }],
  [{ k: 'wisp', w: 'legend', n: 1 }],
];

// 40라운드 보스가 나올 때 11번째까지 깨지 못했으면 진다 (판이 80라운드가 되면 41라운드로)
export const STORY_LOSS = { round: 40, need: 11 };

export const CREEP = {
  tiers: [
    { hp: 2000, armor: 2, mres: 0, wood: 1 },
    { hp: 8000, armor: 5, mres: 10, wood: 2 },
    { hp: 25000, armor: 10, mres: 20, wood: 3 },
  ],
  repeatGrow: 1.5, // 3단계 뒤로는 잡을 때마다 체력 ×1.5
  respawn: 15,
};
