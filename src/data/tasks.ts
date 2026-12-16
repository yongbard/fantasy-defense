import type { Reward, WispKind } from '../core/types';

// 퇴치 과제(hunt)·현상금(bounty). 과제 보스 체력 = 그 라운드 몹 체력 × hpMult
export interface TaskDef { id: string; name: string; kind: 'hunt' | 'bounty'; open: number; last: number; hpMult: number; rewards: Reward[] }

const w = (wd: number): Reward => ({ k: 'wood', n: wd });
export const TASKS: TaskDef[] = [
  { id: 'ogre', name: '오우거 두목', kind: 'hunt', open: 15, last: 20, hpMult: 18, rewards: [w(3), { k: 'wisp', w: 'random', n: 1 }] },
  { id: 'wolfking', name: '늑대 왕', kind: 'hunt', open: 15, last: 24, hpMult: 21, rewards: [w(3), { k: 'wisp', w: 'uncommon', n: 2 }] },
  { id: 'spiderqueen', name: '독거미 여왕', kind: 'hunt', open: 15, last: 28, hpMult: 24, rewards: [w(4), { k: 'wisp', w: 'special', n: 1 }] },
  { id: 'trollchief', name: '트롤 족장', kind: 'hunt', open: 15, last: 32, hpMult: 27, rewards: [w(4), { k: 'gold', n: 1000 }] },
  { id: 'boneknight', name: '해골 기사', kind: 'hunt', open: 15, last: 36, hpMult: 30, rewards: [w(5), { k: 'wisp', w: 'rare', n: 1 }] },
  { id: 'wyvern', name: '와이번', kind: 'hunt', open: 15, last: 39, hpMult: 33, rewards: [w(5), { k: 'wisp', w: 'special', n: 2 }] },
  { id: 'banditlord', name: '도적단 수령', kind: 'bounty', open: 20, last: 39, hpMult: 75, rewards: [{ k: 'wisp', w: 'special', n: 1 }, { k: 'gold', n: 1500 }, w(3)] },
  { id: 'darkmage', name: '흑마법사', kind: 'bounty', open: 20, last: 39, hpMult: 105, rewards: [{ k: 'wisp', w: 'rare', n: 1 }, { k: 'gold', n: 3000 }, w(3)] },
  { id: 'blackdragon', name: '흑룡', kind: 'bounty', open: 20, last: 39, hpMult: 150, rewards: [{ k: 'wisp', w: 'legend', n: 1 }, w(5)] },
];

export const HUNT_SEC = 60, BOUNTY_SEC = 90, NO_WISP_ROUNDS = 2;
export const SEARCH = { cd: 40, table: [['random', 50], ['uncommon', 50]] as [WispKind, number][] };
