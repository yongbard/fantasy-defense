// 스토리 건물과 크립: 스토리·크립 칸 유닛이 친다. 깨면 보상
import { hitDamage } from './combat';
import { giveWisp, unitAtk } from './economy';
import { rand } from './rng';
import { addUnit } from './state';
import type { GameState, Reward, UnitInst } from './types';
import { CREEP, STORIES, STORY_CHOICE } from '../data/stories';
import { UNITS } from '../data/units';

const TICK = 0.05; // world.TICK 과 같다 (world 가 이 파일을 불러서 따로 둔다)

export function applyReward(st: GameState, r: Reward): void {
  if (r.k === 'gold') st.gold += r.n;
  else if (r.k === 'wood') st.wood += r.n;
  else if (r.k === 'wisp') giveWisp(st, r.w, r.n);
  else if (r.k === 'highRoll') st.highRolls += r.n;
  else if (r.k === 'choice') st.storyChoice = true;
  else {
    const list = Object.values(UNITS).filter(u => u.grade === r.grade);
    for (let i = 0; i < r.n; i++) addUnit(st, list[Math.floor(rand(st.rng) * list.length)].id);
  }
}

export function chooseStory(st: GameState, option: 0 | 1): void {
  if (!st.storyChoice) return;
  st.storyChoice = false;
  for (const r of STORY_CHOICE[option]) applyReward(st, r);
}

export function creepHpAt(kills: number): number {
  const tier = Math.min(2, kills);
  return CREEP.tiers[tier].hp * Math.pow(CREEP.repeatGrow, Math.max(0, kills - 2));
}

// 한 유닛이 이 틱에 주는 피해 (공격 주기가 안 됐으면 0). 스킬은 damage 만, 범위 무시
function hit(st: GameState, u: UnitInst, armor: number, mres: number, atkPct: number): number {
  const def = UNITS[u.def];
  u.cd -= TICK;
  if (u.cd > 0) return 0;
  u.cd = def.interval;
  const atk = unitAtk(st, def) * (1 + atkPct / 100);
  let dmg = hitDamage(atk, def.dmg, armor, mres);
  u.mana++;
  for (const sk of def.skills) {
    if (sk.effect.kind !== 'damage') continue;
    if (sk.trigger === 'chance' ? rand(st.rng) < sk.p : u.mana >= sk.cost) {
      if (sk.trigger === 'mana') u.mana = 0;
      dmg += hitDamage(atk * sk.effect.mult, def.dmg, armor, mres);
    }
  }
  return dmg;
}

export function storyTick(st: GameState, atkPct: number): void {
  const s = STORIES[st.storyIdx];
  if (s) {
    for (const u of st.story) {
      if (!u) continue;
      st.storyHp -= hit(st, u, s.armor, s.mres, atkPct);
      if (st.storyHp > 0) continue;
      // 깼다: 남은 피해는 버리고 보상 → 다음 지역
      for (const r of s.rewards) applyReward(st, r);
      if (st.round <= s.bonusRound) giveWisp(st, 'random', 1);
      st.fx.push({ k: 'story', idx: st.storyIdx });
      st.storyIdx++;
      st.storyHp = STORIES[st.storyIdx]?.hp ?? 0;
      break;
    }
  }

  if (st.creepWait > 0) {
    st.creepWait = Math.max(0, st.creepWait - TICK);
    return;
  }
  const c = CREEP.tiers[st.creepTier];
  for (const u of st.creep) {
    if (!u) continue;
    st.creepHp -= hit(st, u, c.armor, c.mres, atkPct);
    if (st.creepHp > 0) continue;
    st.wood += c.wood;
    st.fx.push({ k: 'creep', tier: st.creepTier });
    st.creepKills++;
    st.creepTier = Math.min(2, st.creepKills);
    st.creepHp = creepHpAt(st.creepKills);
    st.creepWait = CREEP.respawn;
    break;
  }
}
