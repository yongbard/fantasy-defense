import { expect, test } from 'vitest';
import { PATH_LEN, pathPos, slotPos } from './path';
import { spawnMob, step, stunMob } from './world';
import { addUnit, newGame } from './state';
import type { Fx, GameState } from './types';
import { BOSS_SEC, LINE_ALARM, LINE_LIMIT, bossSpec } from '../data/waves';
import { PATH } from '../data/layout';

const run = (st: GameState, ticks: number) => {
  const fx: Fx[] = [];
  for (let i = 0; i < ticks; i++) { step(st); fx.push(...st.fx); st.fx = []; }
  return fx;
};
const toBoss = (st: GameState, r: number) => { st.round = r - 1; st.roundT = 29.99; st.spawnLeft = 0; run(st, 1); };

test('pathPos 는 한 바퀴 돌면 제자리, 왼쪽 위에서 출발해 아래로 내려간다', () => {
  expect(pathPos(0)).toEqual({ x: PATH.x0, y: PATH.y0 });
  expect(pathPos(PATH_LEN)).toEqual(pathPos(0));
  expect(pathPos(100)).toEqual({ x: PATH.x0, y: PATH.y0 + 100 });
  const h = PATH.y1 - PATH.y0;
  expect(pathPos(h + 50)).toEqual({ x: PATH.x0 + 50, y: PATH.y1 });
  expect(slotPos(0).x).toBeGreaterThan(PATH.x0);
});

test('30초(600 틱) 뒤 라운드 2, 몹 20 마리, 위습 +1', () => {
  const st = newGame(1);
  run(st, 600);
  expect(st.round).toBe(2);
  expect(st.mobs.length).toBe(20);
  expect(st.wisps).toBe(4);
});

test('몹 100 마리면 lost line, 90 을 넘는 틱에 alarm fx 한 번', () => {
  const st = newGame(1);
  for (let i = 0; i < LINE_ALARM - 1; i++) spawnMob(st, false);
  const fx = run(st, 400);
  expect(fx.filter(f => f.k === 'alarm').length).toBe(1);
  expect(st.phase).toBe('lost');
  expect(st.lostBy).toBe('line');
  expect(st.mobs.length).toBe(LINE_LIMIT);
});

test('10라운드는 보스만, 90초 못 잡으면 lost boss', () => {
  const st = newGame(1);
  toBoss(st, 10);
  expect(st.round).toBe(10);
  expect(st.phase).toBe('boss');
  expect(st.mobs.filter(m => m.boss).length).toBe(1);
  run(st, 200);
  expect(st.mobs.filter(m => !m.boss).length).toBe(0);
  run(st, BOSS_SEC * 20);
  expect(st.phase).toBe('lost');
  expect(st.lostBy).toBe('boss');
});

test('보스 라운드 중에는 roundT 가 멈추고, 보스를 잡으면 바로 11라운드·midOpen', () => {
  const st = newGame(1);
  toBoss(st, 10);
  const t = st.roundT;
  run(st, 100);
  expect(st.roundT).toBe(t);
  const wood = st.wood, wisps = st.wisps;
  st.mobs.find(m => m.boss)!.hp = 0;
  run(st, 1);
  expect(st.round).toBe(11);
  expect(st.phase).toBe('wave');
  expect(st.midOpen).toBe(true);
  expect(st.wood).toBe(wood + bossSpec(10).wood);
  expect(st.wisps).toBe(wisps + 1);
});

test('40라운드 보스를 잡으면 won', () => {
  const st = newGame(1);
  st.storyIdx = 13; // 스토리 패배(40라운드 시작)에 안 걸리게
  toBoss(st, 40);
  st.mobs.find(m => m.boss)!.hp = 0;
  run(st, 1);
  expect(st.phase).toBe('won');
});

test('39라운드 몹은 체력 1', () => {
  const st = newGame(1);
  st.round = 38; st.roundT = 29.99; st.spawnLeft = 0;
  run(st, 30);
  expect(st.round).toBe(39);
  expect(st.mobs.length).toBeGreaterThan(0);
  expect(st.mobs.every(m => m.hp === 1)).toBe(true);
});

test('스턴 중인 몹은 움직이지 않고, 보스는 stunResist 만큼 짧다', () => {
  const st = newGame(1);
  const m = spawnMob(st, false);
  stunMob(st, m, 1);
  const s = m.s;
  run(st, 10);
  expect(m.s).toBe(s);
  run(st, 15);
  expect(m.s).toBeGreaterThan(s);
  const b = spawnMob(st, true);
  stunMob(st, b, 2);
  expect(b.stun).toBeCloseTo(2 * (1 - bossSpec(st.round).stunResist));
});

test('유닛이 사거리 안 몹을 쳐서 죽이면 골드와 dead fx', () => {
  const st = newGame(1);
  st.spawnLeft = 0;
  addUnit(st, 'sunknight');
  const m = spawnMob(st, false);
  const gold = st.gold;
  const fx = run(st, 200);
  expect(st.mobs).not.toContain(m);
  expect(st.gold).toBe(gold + m.gold);
  expect(fx.some(f => f.k === 'hit')).toBe(true);
  expect(fx.some(f => f.k === 'dead')).toBe(true);
});

test('같은 시드·같은 입력이면 1000 틱 뒤 상태가 같다', () => {
  const a = newGame(7), b = newGame(7);
  for (const st of [a, b]) for (const d of ['archer', 'frostqueen', 'shadowlord', 'poisoner']) addUnit(st, d);
  run(a, 1000); run(b, 1000);
  expect(JSON.stringify(a)).toBe(JSON.stringify(b));
});
