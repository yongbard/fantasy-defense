import { TICK } from './world';

// 실제 프레임 시간 → 틱 수. 앱을 내렸다 올려도 한 프레임은 MAX_FRAME 까지만 센다
export const MAX_FRAME = 0.25;

export function advanceFrame(acc: number, realDt: number, speed: 0 | 1 | 2): { steps: number; acc: number } {
  if (speed === 0) return { steps: 0, acc };
  acc += Math.min(realDt, MAX_FRAME) * speed;
  const steps = Math.floor(acc / TICK + 1e-9);
  return { steps, acc: Math.max(0, acc - steps * TICK) };
}
