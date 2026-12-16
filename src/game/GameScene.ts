import Phaser from 'phaser';
import { auras } from '../core/combat';
import { advanceFrame } from '../core/clock';
import { pathPos, slotPos } from '../core/path';
import { clearSave, saveGame } from '../core/save';
import { addUnit, moveUnit, newGame, unitAt } from '../core/state';
import type { GameState, Loc, UnitInst } from '../core/types';
import { spawnMob, step } from '../core/world';
import { FIELD, FIELD_COLS, FIELD_ROWS, PATH } from '../data/layout';
import { UNITS } from '../data/units';
import { LINE_ALARM, LINE_LIMIT, ROUND_SEC } from '../data/waves';
import { TASKS } from '../data/tasks';
import { CREEP, STORIES } from '../data/stories';
import { button, INK, text, unitBadge, type Button } from './draw';
import { Panels } from './panels';

const MAX_LINES = 60, MAX_RINGS = 20, MAX_FLOATS = 30;
const BADGE = 64;
type Line = { x1: number; y1: number; x2: number; y2: number; t: number; c: number };
type Ring = { x: number; y: number; r: number; t: number };

export class GameScene extends Phaser.Scene {
  st!: GameState;
  speed: 0 | 1 | 2 = 1;
  private lastSpeed: 1 | 2 = 1;
  private acc = 0;
  private dyn!: Phaser.GameObjects.Graphics;
  private badges: (Phaser.GameObjects.Container | null)[] = [];
  private badgeSig = '';
  private lines: Line[] = [];
  private rings: Ring[] = [];
  private floats: Phaser.GameObjects.Text[] = [];
  private hud!: { round: Phaser.GameObjects.Text; time: Phaser.GameObjects.Text; mobs: Phaser.GameObjects.Text; task: Phaser.GameObjects.Text; res: Phaser.GameObjects.Text; aura: Phaser.GameObjects.Text; fps?: Phaser.GameObjects.Text };
  private pauseBtn!: Button;
  private speedBtn!: Button;
  selected: Loc | null = null;
  private drag: { from: Loc; x: number; y: number; px: number; py: number; ghost: Phaser.GameObjects.Container | null } | null = null;
  private ended = false;
  private perf = false; // 성능 시험 판은 저장하지 않는다
  /** 패널(작업 11)이 끼어드는 자리: 선택이 바뀔 때, 칸 밖에 놓을 곳 찾기, 매 프레임 갱신 */
  onSelect: (loc: Loc | null) => void = () => {};
  dropTarget: (x: number, y: number) => Loc | null = () => null;
  onTick: () => void = () => {};
  onDragOver: (x: number, y: number) => void = () => {};

  constructor() { super('game'); }

  init(data: { state?: GameState }) {
    this.st = data.state ?? newGame(Date.now() % 1e9);
    this.speed = 1; this.lastSpeed = 1; this.acc = 0; this.ended = false; this.selected = null; this.drag = null;
    this.badges = []; this.badgeSig = ''; this.lines = []; this.rings = []; this.floats = [];
  }

  create() {
    const perf = this.perf = new URLSearchParams(location.search).has('perf');
    if (perf) this.perfState();

    this.drawBoard();
    this.dyn = this.add.graphics().setDepth(5);
    this.badges = new Array(this.st.field.length).fill(null);
    for (let i = 0; i < MAX_FLOATS; i++) this.floats.push(text(this, 0, 0, '', 20, '#ffd76a').setOrigin(0.5).setDepth(8).setVisible(false));

    this.hud = {
      round: text(this, 20, 34, '', 32).setOrigin(0, 0.5),
      time: text(this, 150, 34, '', 30).setOrigin(0, 0.5),
      mobs: text(this, 260, 34, '', 30).setOrigin(0, 0.5),
      task: text(this, 430, 34, '', 24, '#ffd76a').setOrigin(0, 0.5),
      res: text(this, 20, 88, '', 26).setOrigin(0, 0.5),
      aura: text(this, 700, 88, '', 22, '#b8a9d9').setOrigin(1, 0.5),
    };
    if (perf) this.hud.fps = text(this, 20, 130, '', 22, '#7fff7f').setDepth(20);
    this.pauseBtn = button(this, 600, 34, 70, 52, '⏸', () => this.setSpeed(this.speed === 0 ? this.lastSpeed : 0), 26);
    this.speedBtn = button(this, 678, 34, 70, 52, '×1', () => this.setSpeed(this.speed === 2 ? 1 : 2), 24);

    new Panels(this);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.pointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.pointerMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.pointerUp(p));

    const save = () => { if (document.visibilityState === 'hidden' && !this.ended && !this.perf) saveGame(this.st, localStorage); };
    document.addEventListener('visibilitychange', save);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', save));
  }

  setSpeed(s: 0 | 1 | 2) {
    if (s !== 0) this.lastSpeed = s;
    this.speed = s;
    this.pauseBtn.set(s === 0 ? '▶' : '⏸');
    this.speedBtn.set(`×${this.lastSpeed}`);
  }

  private perfState() {
    const st = this.st;
    st.spawnLeft = 0;
    for (const d of Object.values(UNITS).filter(u => u.grade === 'legend').slice(0, 14)) addUnit(st, d.id);
    while (st.field.includes(null)) addUnit(st, 'frostqueen');
    for (let i = 0; i < LINE_LIMIT - 1; i++) { const m = spawnMob(st, false); m.s = i * 25; m.hp = m.maxHp = 1e15; }
  }

  private drawBoard() {
    const g = this.add.graphics().setDepth(0);
    g.lineStyle(44, 0x2e2540, 1).strokeRect(PATH.x0, PATH.y0, PATH.x1 - PATH.x0, PATH.y1 - PATH.y0);
    g.lineStyle(2, 0x4d3f6b, 1).strokeRect(PATH.x0, PATH.y0, PATH.x1 - PATH.x0, PATH.y1 - PATH.y0);
    for (let r = 0; r < FIELD_ROWS; r++) for (let c = 0; c < FIELD_COLS; c++) {
      g.fillStyle(0x1d1729, 1).fillRoundedRect(FIELD.x + c * FIELD.cell + 3, FIELD.y + r * FIELD.cell + 3, FIELD.cell - 6, FIELD.cell - 6, 8);
    }
    g.fillStyle(0x6b5a91, 1).fillTriangle(PATH.x0 - 12, PATH.y0 + 30, PATH.x0 + 12, PATH.y0 + 30, PATH.x0, PATH.y0 + 50); // 출발 방향
  }

  // ---- 입력: 누르면 선택, 끌면 옮기기 ----
  slotAt(x: number, y: number): number {
    const c = Math.floor((x - FIELD.x) / FIELD.cell), r = Math.floor((y - FIELD.y) / FIELD.cell);
    return c >= 0 && c < FIELD_COLS && r >= 0 && r < FIELD_ROWS ? r * FIELD_COLS + c : -1;
  }

  startDrag(from: Loc, x: number, y: number) {
    if (this.ended || !unitAt(this.st, from)) return;
    this.drag = { from, x, y, px: x, py: y, ghost: null };
  }

  private pointerDown(p: Phaser.Input.Pointer) {
    const i = this.slotAt(p.x, p.y);
    if (i >= 0 && this.st.field[i]) this.startDrag({ at: 'field', i }, p.x, p.y);
  }

  private pointerMove(p: Phaser.Input.Pointer) {
    const d = this.drag;
    if (!d) return;
    if (!d.ghost && Math.hypot(p.x - d.x, p.y - d.y) > 14) {
      d.ghost = unitBadge(this, UNITS[unitAt(this.st, d.from)!.def], BADGE).setDepth(30).setAlpha(0.85);
    }
    d.ghost?.setPosition(p.x, p.y);
    d.px = p.x; d.py = p.y;
    if (d.ghost) this.onDragOver(p.x, p.y);
  }

  private pointerUp(p: Phaser.Input.Pointer) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (!d.ghost) return this.select(d.from); // 끌지 않았으면 누른 것
    d.ghost.destroy();
    const i = this.slotAt(p.x, p.y);
    const to: Loc | null = i >= 0 ? { at: 'field', i } : this.dropTarget(p.x, p.y);
    if (to) { moveUnit(this.st, d.from, to); this.select(null); }
  }

  /** 끄는 중 손가락 위치 (끌기가 시작된 뒤에만) */
  dragPos(): { x: number; y: number } | null {
    return this.drag?.ghost ? { x: this.drag.px, y: this.drag.py } : null;
  }

  /** 지금 끌고 있는 유닛 (끌기가 시작된 뒤에만) */
  dragging(): string | null {
    return this.drag?.ghost ? unitAt(this.st, this.drag.from)?.def ?? null : null;
  }

  // 가운데에 잠깐 뜨는 알림 (스토리 격파 등)
  toast(msg: string, color = '#ffd76a') {
    const t = text(this, 360, 520, msg, 34, color).setOrigin(0.5).setDepth(45).setStroke('#14101c', 6);
    this.tweens.add({ targets: t, y: 470, alpha: 0, delay: 900, duration: 300, onComplete: () => t.destroy() });
  }

  select(loc: Loc | null) {
    this.selected = loc;
    this.onSelect(loc);
  }

  // ---- 매 프레임 ----
  update(_t: number, delta: number) {
    if (!this.ended) {
      const f = advanceFrame(this.acc, delta / 1000, this.speed);
      this.acc = f.acc;
      for (let i = 0; i < f.steps && !this.ended; i++) {
        step(this.st);
        this.consumeFx();
        if (this.st.phase === 'won' || this.st.phase === 'lost') this.finish();
      }
    }
    this.syncBadges();
    this.drawDynamic(delta / 1000);
    this.drawHud();
    this.onTick();
  }

  private consumeFx() {
    for (const f of this.st.fx) {
      if (f.k === 'hit') {
        const m = this.st.mobs.find(x => x.id === f.to);
        if (!m) continue;
        const a = slotPos(f.from), b = pathPos(m.s);
        this.lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, t: 0.1, c: f.dmg === 'magic' ? 0x7fb2ff : f.dmg === 'blast' ? 0xffa24a : 0xffffff });
        if (this.lines.length > MAX_LINES) this.lines.shift();
      } else if (f.k === 'skill') {
        this.rings.push({ x: f.x, y: f.y, r: Math.max(30, f.radius), t: 0.3 });
        if (this.rings.length > MAX_RINGS) this.rings.shift();
      } else if (f.k === 'dead') {
        const t = this.floats.find(x => !x.visible);
        if (t) { t.setText(`+${f.gold}`).setPosition(f.x, f.y).setVisible(true).setAlpha(1).setData('t', 0.6); }
      } else if (f.k === 'story') {
        this.toast(`${STORIES[f.idx].name} 격파!`);
      } else if (f.k === 'task') {
        const name = TASKS.find(t => t.id === f.id)!.name;
        this.toast(f.ok ? `${name} 처치!` : `${name} 놓침`, f.ok ? '#ffd76a' : '#ff6b6b');
      } else if (f.k === 'creep') {
        this.toast(`크립 처치 +목재 ${CREEP.tiers[f.tier].wood}`, '#9fe08a');
      } else if ((f.k === 'round' || f.k === 'boss') && !this.perf) {
        saveGame(this.st, localStorage);
      }
    }
    this.st.fx = [];
  }

  // 칸이 바뀌었을 때만 배지를 다시 만든다
  syncBadges() {
    const sig = this.st.field.map(u => (u ? `${u.uid}` : '-')).join(',');
    if (sig === this.badgeSig) return;
    this.badgeSig = sig;
    this.st.field.forEach((u, i) => {
      const old = this.badges[i];
      if (old && old.getData('uid') === u?.uid) return;
      old?.destroy();
      this.badges[i] = null;
      if (!u) return;
      const p = slotPos(i);
      this.badges[i] = unitBadge(this, UNITS[u.def], BADGE).setPosition(p.x, p.y).setDepth(4).setData('uid', u.uid);
    });
  }

  private drawDynamic(dt: number) {
    const g = this.dyn.clear();
    if (this.selected?.at === 'field') {
      const p = slotPos(this.selected.i);
      g.lineStyle(4, 0xffe28a, 1).strokeCircle(p.x, p.y, BADGE / 2 + 5);
      const u = unitAt(this.st, this.selected);
      if (u) g.lineStyle(1, 0xffe28a, 0.35).strokeCircle(p.x, p.y, UNITS[u.def].range);
    }
    for (const m of this.st.mobs) {
      const p = pathPos(m.s);
      if (m.task) {
        g.fillStyle(0x8a6d1f, 1).fillCircle(p.x, p.y, 22);
        g.lineStyle(4, 0xffd76a, 1).strokeCircle(p.x, p.y, 22);
        g.fillStyle(0x000000, 0.6).fillRect(p.x - 36, p.y - 38, 72, 7);
        g.fillStyle(0xffd76a, 1).fillRect(p.x - 36, p.y - 38, 72 * Math.max(0, m.hp / m.maxHp), 7);
      } else if (m.boss) {
        g.fillStyle(0xc0392b, 1).fillCircle(p.x, p.y, 26);
        g.fillStyle(0x000000, 0.6).fillRect(p.x - 40, p.y - 42, 80, 8);
        g.fillStyle(0xff5e5e, 1).fillRect(p.x - 40, p.y - 42, 80 * Math.max(0, m.hp / m.maxHp), 8);
      } else {
        g.fillStyle(0x8fd17a, 1).fillCircle(p.x, p.y, 11);
      }
      if (m.stun > 0) g.lineStyle(3, 0xffe066, 1).strokeCircle(p.x, p.y, m.boss ? 31 : 15);
    }
    this.lines = this.lines.filter(l => (l.t -= dt) > 0);
    for (const l of this.lines) g.lineStyle(2, l.c, Math.min(1, l.t * 10)).lineBetween(l.x1, l.y1, l.x2, l.y2);
    this.rings = this.rings.filter(r => (r.t -= dt) > 0);
    for (const r of this.rings) g.lineStyle(3, 0xd9b3ff, r.t / 0.3).strokeCircle(r.x, r.y, r.r * (1.3 - r.t));
    for (const t of this.floats) {
      if (!t.visible) continue;
      const left = (t.getData('t') as number) - dt;
      t.setData('t', left).setY(t.y - 40 * dt).setAlpha(Math.max(0, left / 0.6));
      if (left <= 0) t.setVisible(false);
    }
  }

  private drawHud() {
    const st = this.st, h = this.hud;
    h.round.setText(`R${st.round}`);
    if (st.phase === 'boss') h.time.setText(`보스 ${Math.ceil(st.bossT)}`).setColor('#ff6b6b');
    else h.time.setText(`${Math.max(0, Math.ceil(ROUND_SEC - st.roundT))}초`).setColor(INK);
    h.task.setText(st.activeTask ? `과제 ${Math.ceil(st.activeTask.t)}` : '');
    const n = st.mobs.filter(m => !m.boss).length;
    const alarm = n >= LINE_ALARM;
    h.mobs.setText(`몹 ${n}/${LINE_LIMIT}`).setColor(alarm ? '#ff5e5e' : INK).setAlpha(alarm && Math.floor(this.time.now / 250) % 2 ? 0.4 : 1);
    h.res.setText(`금 ${Math.floor(st.gold)}   목재 ${st.wood}   위습 ${st.wisps}`);
    const a = auras(st.field.filter((u): u is UnitInst => u !== null).map(u => UNITS[u.def]));
    h.aura.setText(`방깎 ${a.armor}/140 · 이감 ${a.slow}/70`);
    h.fps?.setText(`fps ${this.game.loop.actualFps.toFixed(0)}`);
  }

  private finish() {
    this.ended = true;
    clearSave(localStorage);
    const st = this.st;
    const msg = st.phase === 'won' ? '승리!' : st.lostBy === 'line' ? '라인이 무너졌습니다' : st.lostBy === 'story' ? '스토리를 막지 못했습니다' : '보스를 잡지 못했습니다';
    this.add.zone(360, 640, 720, 1280).setInteractive().setDepth(50); // 뒤의 패널·칸을 못 누르게 막는다
    const g = this.add.graphics().setDepth(50);
    g.fillStyle(0x000000, 0.7).fillRect(0, 0, 720, 1280);
    g.fillStyle(0x2a2238, 1).fillRoundedRect(110, 440, 500, 360, 20);
    g.lineStyle(3, st.phase === 'won' ? 0xf39c12 : 0x8f7bc0, 1).strokeRoundedRect(110, 440, 500, 360, 20);
    text(this, 360, 520, msg, 40, st.phase === 'won' ? '#ffd76a' : INK).setOrigin(0.5).setDepth(51);
    text(this, 360, 590, `${st.round}라운드까지`, 28, '#b8a9d9').setOrigin(0.5).setDepth(51);
    const b = button(this, 360, 710, 280, 84, '새 판', () => this.scene.start('game', { state: newGame(Date.now() % 1e9) }), 32);
    for (const o of [b.g, b.t, b.zone]) o.setDepth(51);
  }
}

