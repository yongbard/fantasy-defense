import { expect, test } from 'vitest';
import { runGame } from './bot';

test('봇 판은 끝나고(won 또는 lost) 같은 시드면 같은 결과', () => {
  const a = runGame(1), b = runGame(1);
  expect(['won', 'lost']).toContain(a.result);
  expect(a).toEqual(b);
  expect(a.rows.length).toBeGreaterThan(0);
});

test('봇은 20라운드 전에 지지 않는다 (시드 1~5)', () => {
  for (let s = 1; s <= 5; s++) expect(runGame(s).round, `seed ${s}`).toBeGreaterThanOrEqual(20);
});

test('봇은 시드 1~5 에서 스토리를 3개 이상 깬다', () => {
  for (let s = 1; s <= 5; s++) expect(runGame(s).stories, `seed ${s}`).toBeGreaterThanOrEqual(3);
});
