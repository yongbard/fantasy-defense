import Phaser from 'phaser';
import type { UnitDef } from '../core/types';
import { GRADE_COLOR } from '../data/units';

export const FONT = 'system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
export const INK = '#eee6d8';

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size = 26, color = INK) {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color });
}

// 등급 색 테두리 동그라미 + 병과 글자 하나
export function unitBadge(scene: Phaser.Scene, def: UnitDef, size: number): Phaser.GameObjects.Container {
  const r = size / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x221b2e, 1).fillCircle(0, 0, r);
  g.lineStyle(Math.max(3, size / 12), GRADE_COLOR[def.grade], 1).strokeCircle(0, 0, r - 2);
  const t = text(scene, 0, 0, def.glyph, Math.round(size * 0.5)).setOrigin(0.5);
  return scene.add.container(0, 0, [g, t]);
}

// 누르는 단추: 둥근 네모 + 글자. 반환한 set 으로 글자·잠김을 바꾼다
export function button(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onTap: () => void, size = 24) {
  const g = scene.add.graphics();
  const t = text(scene, x, y, label, size).setOrigin(0.5).setAlign('center');
  let enabled = true;
  const paint = () => {
    g.clear().fillStyle(enabled ? 0x3a2f52 : 0x2a2433, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 10);
    g.lineStyle(2, enabled ? 0x8f7bc0 : 0x4a4258, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 10);
    t.setColor(enabled ? INK : '#6f6680');
  };
  paint();
  // 이 단추 위에서 누르기가 시작됐을 때만 반응한다 (유닛을 끌어다 단추 위에 놓아도 눌리지 않게)
  let armed = false;
  const zone = scene.add.zone(x, y, w, h).setInteractive()
    .on('pointerdown', () => { armed = true; })
    .on('pointerout', () => { armed = false; })
    .on('pointerup', () => { if (enabled && armed) onTap(); armed = false; });
  return {
    g, t, zone,
    set(label?: string, on = true) { if (label !== undefined) t.setText(label); enabled = on; paint(); },
    destroy() { g.destroy(); t.destroy(); zone.destroy(); },
  };
}
export type Button = ReturnType<typeof button>;
