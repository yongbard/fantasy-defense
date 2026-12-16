import { expect, test } from 'vitest';
import { chooseStory } from './story';
import { addUnit, moveUnit, newGame } from './state';
import { step, TICK } from './world';
import type { Fx, GameState } from './types';
import { CREEP, STORIES, STORY_LOSS } from '../data/stories';
import { START } from '../data/economy';

const run = (st: GameState, ticks: number) => {
  const fx: Fx[] = [];
  for (let i = 0; i < ticks; i++) { step(st); fx.push(...st.fx); st.fx = []; }
  return fx;
};
// 유닛을 넣고 스토리(또는 크립) 칸으로 옮긴다
const put = (st: GameState, def: string, at: 'story' | 'creep', i = 0) => {
  addUnit(st, def);
  const fi = st.field.findIndex(u => u?.def === def);
  moveUnit(st, { at: 'field', i: fi }, { at, i });
};

test('스토리 칸 유닛이 건물을 깨면 보상과 다음 지역, 기한 안이면 위습 +1', () => {
  const st = newGame(1);
  put(st, 'sunknight', 'story');
  st.storyHp = 1;
  const fx = run(st, 5);
  expect(st.storyIdx).toBe(1);
  expect(fx.some(f => f.k === 'story' && f.idx === 0)).toBe(true);
  expect(st.wisps).toBe(START.wisps + 2); // 보상 랜덤 위습 1 + 기한 보너스 1
  expect(st.gold).toBeGreaterThanOrEqual(START.gold + 100);
});

test('기한이 지나 깨면 보너스 위습 없음', () => {
  const st = newGame(1);
  st.round = STORIES[0].bonusRound + 1;
  put(st, 'sunknight', 'story');
  st.storyHp = 1;
  run(st, 5);
  expect(st.storyIdx).toBe(1);
  expect(st.wisps).toBe(START.wisps + 1);
});

test('깨는 틱의 남은 피해는 다음 지역으로 안 넘어간다', () => {
  const st = newGame(1);
  for (let i = 0; i < 6; i++) put(st, 'shadowlord', 'story', i);
  st.storyHp = 1;
  step(st);
  expect(st.storyIdx).toBe(1);
  expect(st.storyHp).toBe(STORIES[1].hp);
});

test('13번까지 다 깨면 스토리 칸 유닛은 아무것도 안 하고 오류도 없다', () => {
  const st = newGame(1);
  put(st, 'sunknight', 'story');
  st.storyIdx = STORIES.length;
  expect(() => run(st, 200)).not.toThrow();
  expect(st.storyIdx).toBe(STORIES.length);
});

test('10번을 깨면 storyChoice, chooseStory(1) 은 전설 위습 1, 두 번은 안 된다', () => {
  const st = newGame(1);
  st.storyIdx = 9;
  st.storyHp = 1;
  put(st, 'sunknight', 'story');
  run(st, 5);
  expect(st.storyIdx).toBe(10);
  expect(st.storyChoice).toBe(true);
  chooseStory(st, 1);
  expect(st.extraWisps.legend).toBe(1);
  expect(st.storyChoice).toBe(false);
  chooseStory(st, 1);
  expect(st.extraWisps.legend).toBe(1);
});

test('40라운드 시작에 11번을 못 깼으면 lost story, 깼으면 보스 라운드', () => {
  const a = newGame(1), b = newGame(1);
  for (const st of [a, b]) { st.round = STORY_LOSS.round - 1; st.roundT = 29.99; st.spawnLeft = 0; }
  a.storyIdx = STORY_LOSS.need - 1;
  b.storyIdx = STORY_LOSS.need;
  run(a, 1); run(b, 1);
  expect(a.phase).toBe('lost');
  expect(a.lostBy).toBe('story');
  expect(b.phase).toBe('boss');
});

test('크립: 표시 유닛이 잡으면 목재, 15초 뒤 다음 단계, 3단계 뒤엔 3단계가 더 세게', () => {
  const st = newGame(1);
  put(st, 'dragonrider', 'creep');
  st.creepHp = 1;
  const wood = st.wood;
  const fx = run(st, 5);
  expect(st.wood).toBe(wood + CREEP.tiers[0].wood);
  expect(fx.some(f => f.k === 'creep')).toBe(true);
  // 다음 크립 체력은 잡는 순간 정해지고, 기다리는 동안은 아무도 못 친다
  expect(st.creepWait).toBeGreaterThan(0);
  expect(st.creepTier).toBe(1);
  expect(st.creepHp).toBe(CREEP.tiers[1].hp);
  run(st, Math.ceil(CREEP.respawn / TICK) - 10);
  expect(st.creepHp).toBe(CREEP.tiers[1].hp);
  run(st, 20);
  expect(st.creepWait).toBe(0);
  st.creepKills = 2; st.creepHp = 1;
  run(st, 5);
  expect(st.creepTier).toBe(2);
  expect(st.creepHp).toBeCloseTo(CREEP.tiers[2].hp * CREEP.repeatGrow, 6);
});

test('스토리 칸 유닛은 라인 몹을 치지 않는다', () => {
  const st = newGame(1);
  put(st, 'archmage', 'story');
  const fx = run(st, 200);
  expect(fx.some(f => f.k === 'hit')).toBe(false);
  expect(st.mobs.length).toBeGreaterThan(0);
});
