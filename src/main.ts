import Phaser from 'phaser';
import { GameScene } from './game/GameScene';
import { TitleScene } from './game/TitleScene';

// ?perf=1 은 몹 99·전설 30 을 깐 판으로 바로 들어가 fps 를 보인다
const perf = new URLSearchParams(location.search).has('perf');

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#14101c',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 1280 },
  scene: perf ? [GameScene, TitleScene] : [TitleScene, GameScene],
});
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game; // 개발 중 콘솔 확인용
