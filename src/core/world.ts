import { auras, hitDamage, mobSpeed, type Auras } from './combat';
import { unitAtk } from './economy';
import { pathPos, slotPos } from './path';
import { rand } from './rng';
import { storyTick } from './story';
import { taskKilled, taskTick } from './tasks';
import type { Effect, GameState, Mob, UnitDef, UnitInst } from './types';
import { UNITS } from '../data/units';
import {
  BONUS_ROUND, BOSS_SEC, LAST_ROUND, LINE_ALARM, LINE_LIMIT, MOBS_PER_ROUND, ROUND_SEC, SPAWN_GAP, bossSpec, isBossRound, mobSpec,
} from '../data/waves';
import { STORY_LOSS } from '../data/stories';

export const TICK = 0.05;

export function spawnMob(st: GameState, boss: boolean): Mob {
  const sp = boss ? bossSpec(st.round) : mobSpec(st.round);
  const hp = !boss && st.round === BONUS_ROUND ? 1 : sp.hp;
  const m: Mob = {
    id: st.nextId++, boss, s: 0, hp, maxHp: hp, armor: sp.armor, mres: sp.mres, speed: sp.speed, stun: 0,
    gold: sp.gold, wood: boss ? bossSpec(st.round).wood : 0, shred: [],
  };
  st.mobs.push(m);
  return m;
}

export function stunMob(st: GameState, m: Mob, sec: number): void {
  const t = m.boss ? sec * (1 - bossSpec(st.round).stunResist) : sec;
  m.stun = Math.max(m.stun, t);
}

const lineCount = (st: GameState) => st.mobs.reduce((n, m) => n + (m.boss ? 0 : 1), 0);

function startRound(st: GameState, r: number) {
  st.round = r;
  if (st.noWispRounds > 0) st.noWispRounds--; // 퇴치 과제 실패 벌칙
  else st.wisps++;
  if (r === STORY_LOSS.round && st.storyIdx < STORY_LOSS.need) { st.phase = 'lost'; st.lostBy = 'story'; return; }
  if (isBossRound(r)) {
    st.phase = 'boss';
    st.bossT = BOSS_SEC;
    spawnMob(st, true);
    st.fx.push({ k: 'boss', round: r });
  } else {
    st.phase = 'wave';
    st.roundT = 0;
    st.spawnLeft = MOBS_PER_ROUND;
    st.spawnT = 0;
    st.fx.push({ k: 'round', round: r });
  }
}

function near(st: GameState, x: number, y: number, r: number): Mob[] {
  return st.mobs.filter(m => { const p = pathPos(m.s); return (p.x - x) ** 2 + (p.y - y) ** 2 <= r * r; });
}

function damage(st: GameState, m: Mob, base: number, def: UnitDef, a: Auras) {
  const armor = m.armor - a.armor - m.shred.reduce((s, x) => s + x.armor, 0);
  m.hp -= hitDamage(base, def.dmg, armor, m.mres);
}

function applyEffect(st: GameState, e: Effect, target: Mob, atk: number, def: UnitDef, a: Auras, slot: number) {
  const tp = pathPos(target.s);
  const radius = 'radius' in e ? e.radius : 0;
  const hits = radius > 0 ? near(st, tp.x, tp.y, radius) : [target];
  for (const m of hits) {
    if (e.kind === 'damage') damage(st, m, atk * e.mult, def, a);
    else if (e.kind === 'stun') stunMob(st, m, e.sec);
    else if (e.kind === 'shred') m.shred.push({ armor: e.armor, t: e.sec });
    else if (m.boss) m.hp -= (m.maxHp * e.pct) / 100;
  }
  st.fx.push({ k: 'skill', slot, x: tp.x, y: tp.y, radius });
}

function attack(st: GameState, u: UnitInst, slot: number, a: Auras) {
  const def = UNITS[u.def];
  u.cd -= TICK * (1 + a.aspdPct / 100);
  if (u.cd > 0) return;
  const p = slotPos(slot);
  const inRange = near(st, p.x, p.y, def.range).filter(m => m.hp > 0);
  if (inRange.length === 0) { u.cd = 0; return; }
  // 라운드 보스 → 과제 보스 → 길에서 가장 앞선 몹
  const target = inRange.find(m => m.boss && !m.task) ?? inRange.find(m => m.task) ?? inRange.reduce((b, m) => (m.s > b.s ? m : b));
  const atk = unitAtk(st, def) * (1 + a.atkPct / 100);
  const tp = pathPos(target.s);
  for (const m of def.splash > 0 ? near(st, tp.x, tp.y, def.splash) : [target]) damage(st, m, atk, def, a);
  u.mana++;
  for (const sk of def.skills) {
    if (sk.trigger === 'chance' ? rand(st.rng) < sk.p : u.mana >= sk.cost) {
      if (sk.trigger === 'mana') u.mana = 0;
      applyEffect(st, sk.effect, target, atk, def, a, slot);
    }
  }
  u.cd = def.interval;
  st.fx.push({ k: 'hit', from: slot, to: target.id, dmg: def.dmg });
}

export function step(st: GameState): void {
  if (st.phase === 'won' || st.phase === 'lost') return;

  if (st.phase === 'wave') {
    st.roundT += TICK;
    st.spawnT += TICK;
    if (st.spawnLeft > 0 && st.spawnT >= SPAWN_GAP - 1e-9) {
      st.spawnT = 0;
      st.spawnLeft--;
      const before = lineCount(st);
      spawnMob(st, false);
      if (before < LINE_ALARM && before + 1 >= LINE_ALARM) st.fx.push({ k: 'alarm' });
    }
  } else {
    st.bossT -= TICK;
    if (st.bossT <= 1e-9) { st.phase = 'lost'; st.lostBy = 'boss'; return; }
  }

  if (st.moneyCd > 0) st.moneyCd = Math.max(0, st.moneyCd - TICK);
  if (st.searchCd > 0) st.searchCd = Math.max(0, st.searchCd - TICK);
  taskTick(st);

  const a = auras(st.field.filter((u): u is UnitInst => u !== null).map(u => UNITS[u.def]));
  for (const m of st.mobs) {
    m.shred = m.shred.filter(x => (x.t -= TICK) > 0);
    if (m.stun > 0) m.stun = Math.max(0, m.stun - TICK);
    else m.s += mobSpeed(m.speed, a.slow) * TICK;
  }

  st.field.forEach((u, i) => { if (u) attack(st, u, i, a); });
  storyTick(st, a.atkPct);

  let bossDied = false;
  st.mobs = st.mobs.filter(m => {
    if (m.hp > 0) return true;
    st.gold += m.gold;
    st.wood += m.wood;
    const p = pathPos(m.s);
    st.fx.push({ k: 'dead', x: p.x, y: p.y, gold: m.gold });
    if (m.task) taskKilled(st, m);
    else if (m.boss) bossDied = true;
    return false;
  });

  if (st.phase === 'boss' && bossDied) {
    if (st.round === 10) st.midOpen = true;
    if (st.round >= LAST_ROUND) { st.phase = 'won'; return; }
    startRound(st, st.round + 1);
  } else if (st.phase === 'wave' && st.roundT >= ROUND_SEC - 1e-9) {
    startRound(st, st.round + 1);
  }

  if (lineCount(st) >= LINE_LIMIT) { st.phase = 'lost'; st.lostBy = 'line'; }
}
