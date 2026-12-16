import { FIELD, FIELD_COLS, PATH } from '../data/layout';

const W = PATH.x1 - PATH.x0, H = PATH.y1 - PATH.y0;
export const PATH_LEN = 2 * (W + H);

// 왼쪽 위에서 출발해 왼쪽 변을 내려가고, 아래 → 오른쪽 위 → 위 변을 거쳐 돌아온다 (화면에서 반시계)
export function pathPos(s: number): { x: number; y: number } {
  let d = ((s % PATH_LEN) + PATH_LEN) % PATH_LEN;
  if (d < H) return { x: PATH.x0, y: PATH.y0 + d };
  d -= H;
  if (d < W) return { x: PATH.x0 + d, y: PATH.y1 };
  d -= W;
  if (d < H) return { x: PATH.x1, y: PATH.y1 - d };
  d -= H;
  return { x: PATH.x1 - d, y: PATH.y0 };
}

export function slotPos(i: number): { x: number; y: number } {
  return { x: FIELD.x + ((i % FIELD_COLS) + 0.5) * FIELD.cell, y: FIELD.y + (Math.floor(i / FIELD_COLS) + 0.5) * FIELD.cell };
}
