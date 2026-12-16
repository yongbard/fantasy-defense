// 퇴치 과제·현상금(누르면 과제 보스가 라인에 나옴)과 탐색
import { giveWisp } from './economy';
import { pick } from './rng';
import { applyReward } from './story';
import type { GameState, Mob, WispKind } from './types';
import { BOUNTY_SEC, HUNT_SEC, NO_WISP_ROUNDS, SEARCH, TASKS } from '../data/tasks';
import { bossSpec, mobSpec } from '../data/waves';

const TICK = 0.05; // world.TICK 과 같다

export function canStartTask(st: GameState, id: string): boolean {
  const t = TASKS.find(x => x.id === id);
  return !!t && !st.taskDone[id] && t.open <= st.round && st.round <= t.last && !st.activeTask && st.phase === 'wave';
}

export function startTask(st: GameState, id: string): boolean {
  if (!canStartTask(st, id)) return false;
  const t = TASKS.find(x => x.id === id)!;
  const b = bossSpec(st.round);
  const hp = mobSpec(st.round).hp * t.hpMult;
  st.mobs.push({ id: st.nextId++, boss: true, task: id, s: 0, hp, maxHp: hp, armor: b.armor, mres: b.mres, speed: b.speed, stun: 0, gold: 0, wood: 0, shred: [] });
  st.activeTask = { id, t: t.kind === 'hunt' ? HUNT_SEC : BOUNTY_SEC };
  return true;
}

export function taskTick(st: GameState): void {
  const a = st.activeTask;
  if (!a) return;
  a.t -= TICK;
  if (a.t > 1e-9) return;
  st.mobs = st.mobs.filter(m => m.task !== a.id);
  st.taskDone[a.id] = 'failed';
  if (TASKS.find(x => x.id === a.id)!.kind === 'hunt') st.noWispRounds = NO_WISP_ROUNDS;
  st.fx.push({ k: 'task', id: a.id, ok: false });
  st.activeTask = null;
}

export function taskKilled(st: GameState, m: Mob): void {
  const id = m.task!;
  for (const r of TASKS.find(x => x.id === id)!.rewards) applyReward(st, r);
  st.taskDone[id] = 'done';
  st.activeTask = null;
  st.fx.push({ k: 'task', id, ok: true });
}

export function canSearch(st: GameState): boolean {
  return st.midOpen && st.searchCd <= 0;
}

export function search(st: GameState): WispKind | null {
  if (!canSearch(st)) return null;
  const w = pick(st.rng, SEARCH.table);
  giveWisp(st, w, 1);
  st.searchCd = SEARCH.cd;
  st.fx.push({ k: 'search', w });
  return w;
}
