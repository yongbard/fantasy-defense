import { expect, test } from 'vitest';
import { canSearch, canStartTask, search, startTask } from './tasks';
import { addUnit, newGame } from './state';
import { spawnMob, step, TICK } from './world';
import type { Fx, GameState } from './types';
import { BOUNTY_SEC, HUNT_SEC, NO_WISP_ROUNDS, SEARCH, TASKS } from '../data/tasks';

const run = (st: GameState, ticks: number) => {
  const fx: Fx[] = [];
  for (let i = 0; i < ticks; i++) { step(st); fx.push(...st.fx); st.fx = []; }
  return fx;
};
const hunt = TASKS.find(t => t.kind === 'hunt')!;
const bounty = TASKS.find(t => t.kind === 'bounty')!;
const at = (r: number) => { const st = newGame(1); st.round = r; st.spawnLeft = 0; st.storyIdx = 13; return st; };

test('15라운드 전에는 퇴치 과제를 못 시작, 15라운드에 시작하면 과제 보스가 나온다', () => {
  const st = at(14);
  expect(canStartTask(st, hunt.id)).toBe(false);
  expect(startTask(st, hunt.id)).toBe(false);
  st.round = 15;
  expect(startTask(st, hunt.id)).toBe(true);
  const m = st.mobs.find(x => x.task === hunt.id)!;
  expect(m.boss).toBe(true);
  expect(st.activeTask).toEqual({ id: hunt.id, t: HUNT_SEC });
});

test('과제 진행 중이거나 보스 라운드면 다른 과제를 못 시작, 한 번 한 과제도 못 한다', () => {
  const st = at(20);
  startTask(st, hunt.id);
  const other = TASKS.filter(t => t.kind === 'hunt')[1];
  expect(canStartTask(st, other.id)).toBe(false);
  const b = at(20);
  b.phase = 'boss';
  expect(canStartTask(b, other.id)).toBe(false);
  const c = at(20);
  c.taskDone[hunt.id] = 'done';
  expect(canStartTask(c, hunt.id)).toBe(false);
});

test('과제 보스를 잡으면 보상·done, 라운드는 그대로', () => {
  const st = at(15);
  startTask(st, hunt.id);
  const wood = st.wood, round = st.round;
  st.mobs.find(x => x.task)!.hp = 0;
  const fx = run(st, 1);
  expect(st.taskDone[hunt.id]).toBe('done');
  expect(st.activeTask).toBeNull();
  expect(st.wood).toBeGreaterThan(wood);
  expect(st.round).toBe(round);
  expect(fx.some(f => f.k === 'task' && f.ok)).toBe(true);
});

test('퇴치 과제 60초 실패: 몹 사라짐, failed, 다음 2라운드 위습 없음, 3번째엔 다시 줌', () => {
  const st = at(15);
  startTask(st, hunt.id);
  st.mobs.find(x => x.task)!.hp = 1e15;
  st.roundT = -1000; // 60초 동안 라운드가 안 넘어가게 (실패 틱과 라운드 틱이 겹치지 않게)
  run(st, Math.ceil(HUNT_SEC / TICK) + 1);
  expect(st.mobs.some(x => x.task)).toBe(false);
  expect(st.taskDone[hunt.id]).toBe('failed');
  expect(st.noWispRounds).toBe(NO_WISP_ROUNDS);
  const w = st.wisps;
  for (let i = 0; i < NO_WISP_ROUNDS; i++) { st.roundT = 29.99; run(st, 1); }
  expect(st.wisps).toBe(w);
  st.roundT = 29.99; run(st, 1);
  expect(st.wisps).toBe(w + 1);
});

test('현상금 실패는 벌칙 없음', () => {
  const st = at(20);
  startTask(st, bounty.id);
  st.mobs.find(x => x.task)!.hp = 1e15;
  run(st, Math.ceil(BOUNTY_SEC / TICK) + 1);
  expect(st.taskDone[bounty.id]).toBe('failed');
  expect(st.noWispRounds).toBe(0);
});

test('라운드 보스와 과제 보스가 같이 있으면 라운드 보스를 먼저 친다', () => {
  const st = at(15);
  addUnit(st, 'archer');
  startTask(st, hunt.id);
  const boss = spawnMob(st, true);
  const fx = run(st, 40);
  const hits = fx.filter(f => f.k === 'hit');
  expect(hits.length).toBeGreaterThan(0);
  expect(hits.every(f => f.k === 'hit' && f.to === boss.id)).toBe(true);
});

test('과제 보스는 라인 몹 수에 안 센다', () => {
  const st = at(15);
  for (let i = 0; i < 99; i++) spawnMob(st, false);
  startTask(st, hunt.id);
  run(st, 1);
  expect(st.phase).toBe('wave');
});

test('탐색: 10라운드 보스 전엔 안 됨, 하면 위습 하나와 쿨 40초, 쿨 중엔 안 됨', () => {
  const st = at(5);
  expect(canSearch(st)).toBe(false);
  expect(search(st)).toBeNull();
  st.midOpen = true;
  const before = st.wisps + st.extraWisps.uncommon;
  expect(search(st)).not.toBeNull();
  expect(st.wisps + st.extraWisps.uncommon).toBe(before + 1);
  expect(st.searchCd).toBe(SEARCH.cd);
  expect(canSearch(st)).toBe(false);
  run(st, Math.ceil(SEARCH.cd / TICK) + 1);
  expect(canSearch(st)).toBe(true);
});
