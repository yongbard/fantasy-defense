import type { Rng } from './rng';

export type Grade = 'common' | 'uncommon' | 'special' | 'unique' | 'rare' | 'randomOnly' | 'legend' | 'hidden';
// 흔함 안흔함 특별함 특수함 희귀함 랜덤전용 전설 히든
export type Tag = 'fly' | 'blink';
export type WispKind = 'random' | 'commonPick' | 'uncommon' | 'special' | 'rare' | 'legend';
export type ExtraWisp = Exclude<WispKind, 'random'>; // 날기·순간이동: 크립 칸에 들어갈 수 있다
export type DmgType = 'phys' | 'magic' | 'blast'; // blast = 방어력 무시 단일 큰 한 방
export type Effect =
  | { kind: 'damage'; mult: number; radius: number } // 공격력 × mult, radius 0 이면 대상만
  | { kind: 'stun'; sec: number; radius: number }
  | { kind: 'shred'; armor: number; sec: number } // 발동형 방깎 (맞은 적에게)
  | { kind: 'bossPct'; pct: number }; // 보스 최대 체력의 pct%
export type Skill =
  | { trigger: 'chance'; p: number; effect: Effect } // 공격할 때 p 확률
  | { trigger: 'mana'; cost: number; effect: Effect }; // 공격마다 마나 1, cost 가 차면 시전
export interface UnitDef {
  id: string; name: string; grade: Grade; glyph: string; // glyph: 화면에 찍는 글자 하나
  atk: number; interval: number; range: number; dmg: DmgType; splash: number;
  armorAura: number; slowAura: number; atkAura: number; aspdAura: number; // 오라는 칸에 있을 때 라인 전체
  skills: Skill[];
  tags: Tag[];
}
export type Reward =
  | { k: 'gold'; n: number } | { k: 'wood'; n: number } | { k: 'wisp'; w: WispKind; n: number }
  | { k: 'highRoll'; n: number } | { k: 'units'; grade: Grade; n: number } | { k: 'choice' };
export interface Recipe { out: string; mats: string[]; wood: number; gold: number } // mats 는 중복 허용

export interface UnitInst { uid: number; def: string; cd: number; mana: number }
export interface Mob {
  id: number; boss: boolean; s: number; hp: number; maxHp: number;
  armor: number; mres: number; speed: number; stun: number; gold: number; wood: number;
  shred: { armor: number; t: number }[]; // 발동형 방깎이 남은 시간
  task?: string; // 과제 보스면 과제 id (boss 도 true)
}
export type UpgradeGroup = 'common' | 'uncommon' | 'special' | 'rare' | 'random' | 'legend'; // 특수함은 special, 히든은 legend 묶음
export type Fx =
  | { k: 'hit'; from: number; to: number; dmg: DmgType } // from 칸 번호, to 몹 id
  | { k: 'skill'; slot: number; x: number; y: number; radius: number }
  | { k: 'dead'; x: number; y: number; gold: number }
  | { k: 'alarm' } | { k: 'round'; round: number } | { k: 'boss'; round: number }
  | { k: 'story'; idx: number } | { k: 'creep'; tier: number }
  | { k: 'task'; id: string; ok: boolean } | { k: 'search'; w: WispKind };
export interface GameState {
  v: 2; seed: number; rng: Rng; // 2a 에서 모양이 바뀌어 2
  round: number; roundT: number; phase: 'wave' | 'boss' | 'won' | 'lost'; lostBy: 'line' | 'boss' | 'story' | null;
  bossT: number; spawnLeft: number; spawnT: number;
  gold: number; wood: number; commonSold: number; wisps: number; // wisps = 랜덤 위습
  extraWisps: Record<ExtraWisp, number>;
  storyIdx: number; storyHp: number; storyChoice: boolean; // storyIdx 13 이면 다 깸, storyChoice = 10번 고르기 대기
  creepTier: number; creepKills: number; creepHp: number; creepWait: number;
  taskDone: Record<string, 'done' | 'failed'>; activeTask: { id: string; t: number } | null;
  noWispRounds: number; searchCd: number;
  field: (UnitInst | null)[]; storage: UnitInst[]; story: (UnitInst | null)[]; creep: (UnitInst | null)[]; mobs: Mob[]; nextId: number;
  upgrades: Record<UpgradeGroup, number>;
  gambleWins: number; highRolls: number; midOpen: boolean;
  moneyCd: number; // 돈 도박 쿨타임(판 시간 초)
  seen: string[]; // 만든 적 있는 유닛 id (도감)
  fx: Fx[]; // 그리기용, 저장 안 함, 장면이 매 프레임 비움
}
export type Loc = { at: 'field' | 'storage' | 'story' | 'creep'; i: number }; // story·creep 은 칸 수가 정해진 자리
