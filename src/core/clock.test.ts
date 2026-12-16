import { expect, test } from 'vitest';
import { advanceFrame } from './clock';

test('긴 프레임은 잘린다: realDt 5초 → 5 틱 (0.25/0.05)', () => {
  expect(advanceFrame(0, 5, 1).steps).toBe(5);
});

test('일시정지면 0 틱, 2배속이면 두 배, 남은 시간은 이어진다', () => {
  expect(advanceFrame(0.03, 0.1, 0)).toEqual({ steps: 0, acc: 0.03 });
  expect(advanceFrame(0, 0.1, 2).steps).toBe(4);
  const a = advanceFrame(0, 0.03, 1);
  expect(a.steps).toBe(0);
  expect(advanceFrame(a.acc, 0.03, 1).steps).toBe(1);
});
