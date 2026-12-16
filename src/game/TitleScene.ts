import Phaser from 'phaser';
import { clearSave, loadGame } from '../core/save';
import { newGame } from '../core/state';
import { button, text } from './draw';

export class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }

  create() {
    text(this, 360, 380, '판타지 랜덤 디펜스', 52).setOrigin(0.5);
    text(this, 360, 450, '뽑고, 조합하고, 버텨라', 26, '#b8a9d9').setOrigin(0.5);
    const saved = loadGame(localStorage);
    button(this, 360, 640, 320, 90, '새 판', () => {
      clearSave(localStorage);
      this.scene.start('game', { state: newGame(Date.now() % 1e9) });
    }, 34);
    if (saved) button(this, 360, 760, 320, 90, `이어 하기 (${saved.round}라운드)`, () => this.scene.start('game', { state: saved }), 30);
  }
}
