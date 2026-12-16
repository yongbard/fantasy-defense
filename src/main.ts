import Phaser from 'phaser';

class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  create() { this.add.text(360, 640, '판타지 랜덤 디펜스', { fontSize: '40px', color: '#eee6d8' }).setOrigin(0.5); }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#14101c',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 1280 },
  scene: [TitleScene],
});
