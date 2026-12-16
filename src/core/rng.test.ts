import { expect, test } from 'vitest';
import { makeRng, pick, rand, type Rng } from './rng';

test('같은 시드는 같은 수열, 상태를 복사하면 이어서 같은 수', () => {
  const a = makeRng(7), b = makeRng(7);
  expect([rand(a), rand(a)]).toEqual([rand(b), rand(b)]);
  const c: Rng = JSON.parse(JSON.stringify(a));
  expect(rand(c)).toBe(rand(a));
});

test('pick 은 가중치를 따른다', () => {
  const r = makeRng(1);
  let x = 0;
  for (let i = 0; i < 10000; i++) if (pick(r, [['x', 3], ['y', 1]]) === 'x') x++;
  expect(x / 10000).toBeGreaterThan(0.72);
  expect(x / 10000).toBeLessThan(0.78);
});

test('가중치 0 인 것은 안 나온다', () => {
  const r = makeRng(2);
  for (let i = 0; i < 1000; i++) expect(pick(r, [['a', 0], ['b', 1]])).toBe('b');
});
