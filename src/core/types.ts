export type Grade = 'common' | 'uncommon' | 'special' | 'unique' | 'rare' | 'legend';
// 흔함 안흔함 특별함 특수함 희귀함 전설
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
}
export interface Recipe { out: string; mats: string[]; wood: number; gold: number } // mats 는 중복 허용
