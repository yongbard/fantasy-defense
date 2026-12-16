import Phaser from 'phaser';
import { canCraft, craft, isKnown, missing, recipeFor, recipesUsing, type MissNode } from '../core/craft';
import { addDex, loadDex } from '../core/save';
import { canSearch, canStartTask, search, startTask } from '../core/tasks';
import { TASKS } from '../data/tasks';
import { buySupply, moneyGamble, unitAtk, unitGamble, upgrade, upgradeCost, useExtraWisp, useHighRoll, useWisp } from '../core/economy';
import { canStand, sellUnit, unitAt } from '../core/state';
import { chooseStory } from '../core/story';
import type { ExtraWisp, Grade, Loc, Reward, Skill, UnitDef, UnitInst, UpgradeGroup } from '../core/types';
import { COMMON_PER_WOOD, GRADUATE_WINS, MONEY_GAMBLE, MONEY_GAMBLE_CD, SELL_GOLD, SUPPLY, UNIT_GAMBLE, UPGRADE, type Tier } from '../data/economy';
import { GRADE_COLOR, GRADE_NAME, GRADE_ORDER, UNITS } from '../data/units';
import { button, INK, text, unitBadge } from './draw';
import { CREEP, STORIES } from '../data/stories';
import { CREEP_SLOTS, STORY_SLOTS } from '../data/layout';
import type { GameScene } from './GameScene';

type Tab = 'storage' | 'wisp' | 'gamble' | 'upgrade' | 'book' | 'story' | 'task' | 'info';
const TOP = 805, BOTTOM = 1180; // 내용 칸
const TIER_NAME: Record<Tier, string> = { low: '하급', mid: '중급', high: '고급' };
const DMG_NAME = { phys: '물리', magic: '마법', blast: '폭발' } as const;
const GROUPS: [UpgradeGroup, string][] = [['common', '흔함'], ['uncommon', '안흔함'], ['special', '특별·특수'], ['rare', '희귀'], ['random', '랜덤전용'], ['legend', '전설']];
const BOOK_GRADES: Grade[] = ['uncommon', 'special', 'rare', 'legend', 'hidden'];
const EXTRA: [ExtraWisp, string][] = [['commonPick', '흔함 선택 위습'], ['uncommon', '안흔함 위습'], ['special', '특별함 위습'], ['rare', '희귀 위습'], ['legend', '전설 위습']];
const TABS: [Tab, string][] = [['storage', '보관함'], ['wisp', '위습'], ['gamble', '도박'], ['upgrade', '강화'], ['book', '조합표'], ['story', '스토리'], ['task', '과제']];
const TAB_X = (i: number) => 52 + i * 102.67, TAB_Y = 1232, TAB_W = 98, TAB_H = 70;
// 스토리 탭 자리
const SLOT_X = (i: number) => 70 + i * 116, STORY_Y = TOP + 165, CREEP_Y = TOP + 320;

function rewardText(rs: Reward[]): string {
  const WN: Record<string, string> = { random: '랜덤 위습', commonPick: '흔함 선택 위습', uncommon: '안흔함 위습', special: '특별함 위습', rare: '희귀 위습', legend: '전설 위습' };
  return rs.map(r => r.k === 'gold' ? `금 ${r.n}` : r.k === 'wood' ? `목재 ${r.n}` : r.k === 'wisp' ? `${WN[r.w]} ${r.n}`
    : r.k === 'highRoll' ? `고급 유닛 생성 ${r.n}` : r.k === 'units' ? `${GRADE_NAME[r.grade]} 유닛 ${r.n}` : '고르기(금·목재 / 전설 위습)').join(', ');
}

const bump = (n: number) => (n < 24 ? n + 3 : n);
const gradeName = (g: Grade) => GRADE_NAME[g];
const tableText = (t: [Grade, number][]) => t.map(([g]) => gradeName(g)).join('·');

function skillText(s: Skill): string {
  const when = s.trigger === 'chance' ? `공격 때 ${Math.round(s.p * 100)}%` : `마나 ${s.cost}`;
  const e = s.effect;
  const area = 'radius' in e && e.radius > 0 ? ' 범위' : '';
  if (e.kind === 'damage') return `${when}: ${e.mult}배${area} 피해`;
  if (e.kind === 'stun') return `${when}: ${e.sec}초${area} 기절`;
  if (e.kind === 'shred') return `${when}: 방어 −${e.armor} (${e.sec}초)`;
  return `${when}: 보스 최대 체력 ${e.pct}%`;
}

export class Panels {
  private tab: Tab = 'wisp';
  private back: Tab = 'wisp'; // 유닛 정보를 닫으면 돌아갈 탭
  private objs: Phaser.GameObjects.GameObject[] = [];
  private sig = '';
  private lastBuild = 0;
  private storagePage = 0;
  private bookGrade: Grade = 'uncommon';
  private bookPick: string | null = null;
  private note = '';
  private live!: Phaser.GameObjects.Graphics; // 스토리 탭의 체력 막대처럼 매 프레임 바뀌는 것
  private liveText!: Phaser.GameObjects.Text[];
  private hover: { tab: Tab; t: number } | null = null;
  private dex = loadDex(localStorage); // 판 밖 도감 (찾은 히든)
  private seenLen = -1;
  private picking = false; // 흔함 선택 위습 고르는 중

  constructor(private scene: GameScene) {
    TABS.forEach(([t, label], i) => button(scene, TAB_X(i), TAB_Y, TAB_W, TAB_H, label, () => this.open(t), 22));
    this.live = scene.add.graphics().setDepth(3);
    this.liveText = [text(scene, 360, TOP + 62, '', 22).setOrigin(0.5).setDepth(4), text(scene, 445, CREEP_Y - 70, '', 22).setOrigin(0.5).setDepth(4)];
    scene.add.graphics().lineStyle(2, 0x3a3150, 1).lineBetween(0, 795, 720, 795);
    scene.onSelect = loc => { if (loc) { this.back = this.tab === 'info' ? this.back : this.tab; this.tab = 'info'; } else if (this.tab === 'info') this.tab = this.back; this.rebuild(); };
    scene.dropTarget = (x, y) => this.dropAt(x, y);
    scene.onDragOver = (x, y) => this.dragOver(x, y);
    scene.onTick = () => this.tick();
    this.rebuild();
  }

  // 끌어 놓을 곳: 스토리 탭의 스토리·크립 칸, 보관함 탭이면 패널 아무 데나, 아래 단추 줄은 보관함
  private dropAt(x: number, y: number): Loc | null {
    const st = this.scene.st;
    if (this.tab === 'story') {
      for (let i = 0; i < STORY_SLOTS; i++) if (Math.abs(x - SLOT_X(i)) < 56 && Math.abs(y - STORY_Y) < 48) return { at: 'story', i };
      for (let i = 0; i < CREEP_SLOTS; i++) if (Math.abs(x - SLOT_X(i)) < 56 && Math.abs(y - CREEP_Y) < 48) return { at: 'creep', i };
    }
    return y > 795 && (this.tab === 'storage' || y > 1190) ? { at: 'storage', i: st.storage.length } : null;
  }

  // 끄는 중에 [스토리]·[보관함] 단추 위에 0.3초 머물면 그 탭을 연다
  private dragOver(x: number, y: number) {
    const i = TABS.findIndex((_, k) => Math.abs(x - TAB_X(k)) < TAB_W / 2 && Math.abs(y - TAB_Y) < TAB_H / 2);
    const t = i >= 0 ? TABS[i][0] : null;
    if (t !== 'story' && t !== 'storage') { this.hover = null; return; }
    if (this.hover?.tab !== t) { this.hover = { tab: t, t: this.scene.time.now }; return; }
    if (this.tab !== t && this.scene.time.now - this.hover.t > 300) { this.tab = t; this.rebuild(); }
  }

  private nameOf(def: string): string { return isKnown(def, this.dex) ? UNITS[def].name : '???'; }

  private open(t: Tab) {
    this.tab = t;
    this.picking = false;
    this.note = '';
    if (this.scene.selected) { this.scene.selected = null; }
    this.rebuild();
  }

  // 상태가 바뀌었을 때만, 0.25초에 한 번까지 다시 그린다
  private tick() {
    const st = this.scene.st;
    if (st.seen.length !== this.seenLen) { this.seenLen = st.seen.length; this.dex = addDex(localStorage, st.seen); }
    const sig = this.signature();
    // 손가락을 단추 위에 멈추고 있으면 move 가 안 오므로, 탭 바꾸기 검사를 매 프레임 한다
    const dp = this.scene.dragPos();
    if (dp) this.dragOver(dp.x, dp.y);
    this.drawLive();
    if (sig === this.sig || this.scene.time.now - this.lastBuild < 250) return;
    this.rebuild();
  }

  private signature(): string {
    const st = this.scene.st, ids = (a: (UnitInst | null)[]) => a.map(u => u?.uid ?? 0).join();
    return [this.tab, Math.floor(st.gold), st.wood, st.wisps, st.highRolls, st.midOpen, st.gambleWins, st.moneyCd > 0, Object.values(st.upgrades).join(),
      ids(st.field), ids(st.storage), ids(st.story), ids(st.creep), st.storyIdx, st.storyChoice, st.creepTier, st.creepWait > 0,
      JSON.stringify(st.extraWisps), JSON.stringify(st.taskDone), st.activeTask?.id, st.searchCd > 0, st.round, JSON.stringify(this.scene.selected),
      this.dex.size, this.picking, this.tab === 'task' ? `${Math.ceil(st.searchCd)}/${Math.ceil(st.activeTask?.t ?? 0)}` : ''].join('|');
  }

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T { this.objs.push(o); return o; }
  // 폰에서는 0.54배쯤으로 줄어서 작은 글자는 3 키운다
  private txt(x: number, y: number, s: string, size = 24, color = INK) { return this.add(text(this.scene, x, y, s, bump(size), color)); }
  private btn(x: number, y: number, w: number, h: number, label: string, on: () => void, enabled = true, size = 22) {
    const b = button(this.scene, x, y, w, h, label, () => { on(); this.rebuild(); }, bump(size));
    b.set(undefined, enabled);
    this.objs.push(b.g, b.t, b.zone);
    return b;
  }

  rebuild() {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.lastBuild = this.scene.time.now;
    const st = this.scene.st;
    this.sig = this.signature();
    if (this.tab === 'info') this.info();
    else if (this.tab === 'storage') this.storage();
    else if (this.tab === 'wisp') this.wisp();
    else if (this.tab === 'gamble') this.gamble();
    else if (this.tab === 'upgrade') this.upgrades();
    else if (this.tab === 'story') this.story();
    else if (this.tab === 'task') this.tasks();
    else this.book();
    this.drawLive();
  }

  // ---- 스토리·크립 ----
  private story() {
    const st = this.scene.st;
    const s = STORIES[st.storyIdx];
    if (s) {
      this.txt(24, TOP + 22, `${st.storyIdx + 1}. ${s.name}`, 28).setOrigin(0, 0.5);
      this.txt(696, TOP + 22, `보너스 ${s.bonusRound}R 까지`, 20, st.round <= s.bonusRound ? '#ffd76a' : '#6f6680').setOrigin(1, 0.5);
    } else this.txt(24, TOP + 22, '모든 지역을 깼습니다', 28, '#ffd76a').setOrigin(0, 0.5);
    if (st.storyChoice) {
      this.btn(190, TOP + 108, 320, 54, '금 3000 + 목재 6', () => chooseStory(st, 0), true, 22);
      this.btn(530, TOP + 108, 320, 54, '전설 위습 1', () => chooseStory(st, 1), true, 22);
    } else if (s) this.txt(24, TOP + 100, `보상: ${rewardText(s.rewards)}`, 19, '#b8a9d9').setWordWrapWidth(670);
    st.story.forEach((u, i) => this.slot({ at: 'story', i }, u, SLOT_X(i), STORY_Y));
    this.add(this.scene.add.graphics()).lineStyle(1, 0x3a3150, 1).lineBetween(20, TOP + 220, 700, TOP + 220);
    this.txt(24, CREEP_Y - 70, `크립 ${st.creepTier + 1}단계 (목재 ${CREEP.tiers[st.creepTier].wood})`, 22).setOrigin(0, 0.5);
    st.creep.forEach((u, i) => this.slot({ at: 'creep', i }, u, SLOT_X(i), CREEP_Y));
    this.txt(260, CREEP_Y, '날기·순간이동 유닛만 들어갑니다', 19, '#6f6680').setOrigin(0, 0.5);
  }

  // 스토리·크립 칸 하나: 빈 칸 틀 + 유닛 배지. 누르면 정보, 끌면 옮기기
  private slot(loc: Loc, u: UnitInst | null, x: number, y: number) {
    this.add(this.scene.add.graphics()).fillStyle(0x1d1729, 1).fillRoundedRect(x - 40, y - 40, 80, 80, 8);
    if (!u) return;
    this.add(unitBadge(this.scene, UNITS[u.def], 64).setPosition(x, y));
    this.add(this.scene.add.zone(x, y, 80, 80).setInteractive())
      .on('pointerdown', (p: Phaser.Input.Pointer) => this.scene.startDrag(loc, p.x, p.y));
  }

  // 매 프레임: 스토리·크립 체력 막대, 크립 칸 빨간 테두리(표시 없는 유닛을 끌 때)
  private drawLive() {
    const g = this.live.clear(), st = this.scene.st;
    const on = this.tab === 'story';
    for (const t of this.liveText) t.setVisible(on);
    if (!on) return;
    const s = STORIES[st.storyIdx];
    if (s) {
      g.fillStyle(0x000000, 0.5).fillRect(30, TOP + 50, 660, 24);
      g.fillStyle(0xd9534f, 1).fillRect(30, TOP + 50, 660 * Math.max(0, st.storyHp / s.hp), 24);
      this.liveText[0].setText(`${Math.ceil(Math.max(0, st.storyHp)).toLocaleString()} / ${s.hp.toLocaleString()}`);
    } else this.liveText[0].setText('');
    if (st.creepWait > 0) this.liveText[1].setText(`다음 크립 ${Math.ceil(st.creepWait)}초`);
    else {
      const max = st.creepHp > 0 ? Math.max(st.creepHp, CREEP.tiers[st.creepTier].hp) : 1;
      g.fillStyle(0x000000, 0.5).fillRect(330, CREEP_Y - 82, 360, 22);
      g.fillStyle(0x9fe08a, 1).fillRect(330, CREEP_Y - 82, 360 * Math.max(0, st.creepHp / max), 22);
      this.liveText[1].setText('');
    }
    const d = this.scene.dragging();
    if (d && !canStand(d, { at: 'creep', i: 0 })) {
      for (let i = 0; i < CREEP_SLOTS; i++) g.lineStyle(3, 0xff5e5e, 1).strokeRoundedRect(SLOT_X(i) - 40, CREEP_Y - 40, 80, 80, 8);
    }
  }

  // ---- 과제 (작업 9) ----
  private tasks() {
    const st = this.scene.st;
    const label = canSearch(st) ? '탐색' : !st.midOpen ? '탐색 (10라운드 보스 뒤)' : `탐색 (${Math.ceil(st.searchCd)}초)`;
    this.btn(170, TOP + 32, 300, 54, label, () => { const w = search(st); if (w) this.scene.toast(`탐색: ${w === 'random' ? '랜덤' : '안흔함'} 위습`, '#9fe08a'); }, canSearch(st), 22);
    const a = st.activeTask;
    if (a) this.txt(696, TOP + 32, `진행 중: ${TASKS.find(t => t.id === a.id)!.name} ${Math.ceil(a.t)}초`, 20, '#ffd76a').setOrigin(1, 0.5);
    TASKS.forEach((t, i) => {
      const y = TOP + 92 + i * 32 + (t.kind === 'bounty' ? 10 : 0);
      this.txt(20, y, `${t.kind === 'bounty' ? '현상금' : '퇴치'} ${t.name}`, 19).setOrigin(0, 0.5);
      this.txt(250, y, `~${t.last}R`, 17, '#9a8fb3').setOrigin(0, 0.5);
      this.txt(318, y, rewardText(t.rewards), 15, '#b8a9d9').setOrigin(0, 0.5);
      const done = st.taskDone[t.id];
      if (done) this.txt(690, y, done === 'done' ? '완료' : '실패', 19, done === 'done' ? '#9fe08a' : '#ff6b6b').setOrigin(1, 0.5);
      else if (st.round < t.open) this.txt(690, y, `${t.open}R부터`, 17, '#6f6680').setOrigin(1, 0.5);
      else if (st.round > t.last) this.txt(690, y, '마감', 17, '#6f6680').setOrigin(1, 0.5);
      else this.btn(645, y, 96, 28, '시작', () => startTask(st, t.id), canStartTask(st, t.id), 17);
    });
  }

  private showGot(u: UnitInst | null) {
    if (!u) return;
    const def = UNITS[u.def];
    this.note = `${gradeName(def.grade)} ${def.name}`;
    const b = unitBadge(this.scene, def, 120).setPosition(360, 460).setDepth(40).setScale(0.4);
    this.scene.tweens.add({ targets: b, scale: 1, duration: 180, yoyo: true, hold: 300, onComplete: () => b.destroy() });
  }

  // ---- 유닛 정보 ----
  private info() {
    const st = this.scene.st, loc = this.scene.selected;
    const u = loc && unitAt(st, loc);
    if (!u) { this.tab = this.back; return this.rebuild(); }
    const d = UNITS[u.def];
    this.add(unitBadge(this.scene, d, 70).setPosition(55, TOP + 45));
    this.txt(105, TOP + 22, d.name, 30);
    this.txt(105, TOP + 58, `${gradeName(d.grade)} · ${DMG_NAME[d.dmg]} · 공격 ${Math.round(unitAtk(st, d))} / ${d.interval}초 · 사거리 ${d.range}`, 20, '#b8a9d9').setWordWrapWidth(420);
    const lines: string[] = [];
    const aura = [d.armorAura && `방깎 ${d.armorAura}`, d.slowAura && `이감 ${d.slowAura}`, d.atkAura && `공격력 +${d.atkAura}%`, d.aspdAura && `공속 +${d.aspdAura}%`].filter(Boolean);
    if (aura.length) lines.push(`오라: ${aura.join(', ')}`);
    if (d.splash) lines.push(`범위 공격 ${d.splash}`);
    for (const s of d.skills) lines.push(skillText(s));
    lines.forEach((l, i) => this.txt(24, TOP + 118 + i * 30, l, 22)); // 둘째 줄이 두 줄로 꺾여도 안 겹치게
    let y = TOP + 128 + lines.length * 30;

    const sell = d.grade === 'common' ? `목재 1/${COMMON_PER_WOOD}` : `금 ${SELL_GOLD[d.grade]}`;
    this.btn(620, TOP + 40, 170, 60, `팔기 (${sell})`, () => { sellUnit(st, loc!); this.scene.select(null); }, true, 20);

    const makes = recipesUsing(d.id);
    const ready = makes.filter(r => canCraft(st, r.out));
    if (ready.length) {
      this.txt(24, y, '지금 만들 수 있음', 22, '#ffd76a');
      y += 34;
      ready.slice(0, 6).forEach((r, i) => {
        const label = isKnown(r.out, this.dex) ? `${UNITS[r.out].name}${r.wood ? ` (목재 ${r.wood})` : ''}` : '??? (새 조합)';
        this.btn(24 + 113 + (i % 3) * 230, y + 30 + Math.floor(i / 3) * 68, 220, 60, label,
          () => { this.showGot(craft(st, r.out)); this.scene.select(null); }, true, 20);
      });
      y += 30 + Math.ceil(Math.min(6, ready.length) / 3) * 68;
    }
    if (makes.length && y < BOTTOM - 30) {
      this.txt(24, y, `재료로 쓰이는 곳: ${makes.map(r => this.nameOf(r.out)).join(', ')}`, 20, '#9a8fb3').setWordWrapWidth(670);
    }
  }

  // ---- 보관함 ----
  private storage() {
    const st = this.scene.st;
    const order = st.storage.map((u, i) => ({ u, i })).sort((a, b) => GRADE_ORDER.indexOf(UNITS[b.u.def].grade) - GRADE_ORDER.indexOf(UNITS[a.u.def].grade));
    const PER = 40, pages = Math.max(1, Math.ceil(order.length / PER));
    this.storagePage = Math.min(this.storagePage, pages - 1);
    this.txt(24, TOP + 4, `보관함 ${st.storage.length} (공격 안 함, 조합 재료로는 씀) · 칸으로 끌어 놓기`, 20, '#9a8fb3');
    order.slice(this.storagePage * PER, (this.storagePage + 1) * PER).forEach(({ u, i }, k) => {
      const x = 52 + (k % 10) * 66, y = TOP + 70 + Math.floor(k / 10) * 70;
      this.add(unitBadge(this.scene, UNITS[u.def], 58).setPosition(x, y));
      this.add(this.scene.add.zone(x, y, 62, 62).setInteractive())
        .on('pointerdown', (p: Phaser.Input.Pointer) => this.scene.startDrag({ at: 'storage', i }, p.x, p.y));
    });
    if (pages > 1) {
      this.btn(560, TOP + 20, 70, 44, '◀', () => { this.storagePage = (this.storagePage + pages - 1) % pages; }, true);
      this.btn(650, TOP + 20, 70, 44, '▶', () => { this.storagePage = (this.storagePage + 1) % pages; }, true);
    }
    if (!st.storage.length) this.txt(360, TOP + 170, '칸이 다 차면 새 유닛이 여기로 옵니다', 24, '#6f6680').setOrigin(0.5);
  }

  // ---- 위습 ----
  private wisp() {
    const st = this.scene.st;
    if (this.picking) {
      this.txt(24, TOP + 20, `흔함 선택 위습: 하나를 고르세요 (${st.extraWisps.commonPick})`, 22, '#ffd76a').setOrigin(0, 0.5);
      Object.values(UNITS).filter(u => u.grade === 'common').forEach((u, k) => {
        this.btn(124 + (k % 3) * 236, TOP + 80 + Math.floor(k / 3) * 64, 222, 54, u.name, () => {
          this.showGot(useExtraWisp(st, 'commonPick', u.id));
          if (st.extraWisps.commonPick <= 0) this.picking = false;
        }, true, 22);
      });
      this.btn(620, TOP + 20, 140, 44, '닫기', () => { this.picking = false; }, true, 20);
      return;
    }
    this.btn(360, TOP + 60, 420, 90, `랜덤 위습 넣기 (${st.wisps})`, () => this.showGot(useWisp(st)), st.wisps > 0, 30);
    this.txt(360, TOP + 125, '흔함 70% · 안흔함 25% · 특별함 5% · 랜덤전용 0.5% · 라운드마다 1개', 17, '#9a8fb3').setOrigin(0.5);
    EXTRA.forEach(([k, name], i) => {
      const y = TOP + 175 + i * 42, n = st.extraWisps[k];
      this.txt(40, y, `${name}  ${n}`, 22, n > 0 ? INK : '#6f6680').setOrigin(0, 0.5);
      this.btn(600, y, 160, 38, '넣기', () => { if (k === 'commonPick') this.picking = true; else this.showGot(useExtraWisp(st, k)); }, n > 0, 20);
    });
    if (this.note) this.txt(360, TOP + 375, `얻음: ${this.note}`, 22, '#ffd76a').setOrigin(0.5);
  }

  // ---- 도박 ----
  private gamble() {
    const st = this.scene.st;
    const tiers: Tier[] = ['low', 'mid', 'high'];
    this.txt(24, TOP + 4, `돈 도박 ${MONEY_GAMBLE_CD}초에 한 번 (졸업 ${Math.min(st.gambleWins, GRADUATE_WINS)}/${GRADUATE_WINS} → 고급 유닛 생성)`, 20, '#b8a9d9');
    tiers.forEach((t, i) => {
      const g = MONEY_GAMBLE[t];
      this.btn(124 + i * 236, TOP + 72, 222, 74, `${TIER_NAME[t]} ${g.cost}금\n${Math.round(g.p * 100)}% → ${g.pay}`, () => {
        const r = moneyGamble(st, t);
        this.note = r ? (r.win ? `돈 도박 성공 +${r.got}` : '돈 도박 실패') : '';
      }, st.gold >= g.cost && !(st.moneyCd > 0), 20);
    });
    this.txt(24, TOP + 122, '유닛 도박 (목재)', 20, '#b8a9d9');
    tiers.forEach((t, i) => {
      const g = UNIT_GAMBLE[t];
      const locked = t === 'mid' && !st.midOpen;
      const label = locked ? `${TIER_NAME[t]}\n10라운드 보스 뒤` : `${TIER_NAME[t]} 목재 ${g.wood}\n${tableText(g.table)}${g.p < 1 ? ` ${Math.round(g.p * 100)}%` : ''}`;
      this.btn(124 + i * 236, TOP + 190, 222, 74, label, () => {
        const before = st.gold;
        const u = unitGamble(st, t);
        if (u) this.showGot(u);
        else this.note = st.gold > before ? `고급 도박 실패, 금 +${st.gold - before}` : '';
      }, !locked && st.wood >= g.wood, 19);
    });
    this.btn(140, TOP + 290, 250, 70, `물품 지원 ${SUPPLY.cost}금\n${tableText(SUPPLY.table)}`, () => this.showGot(buySupply(st)), st.gold >= SUPPLY.cost, 19);
    if (st.highRolls > 0) this.btn(420, TOP + 290, 250, 70, `고급 유닛 생성 (${st.highRolls})`, () => this.showGot(useHighRoll(st)), true, 20);
    if (this.note) this.txt(360, TOP + 352, this.note, 22, '#ffd76a').setOrigin(0.5);
  }

  // ---- 강화 ----
  private upgrades() {
    const st = this.scene.st;
    GROUPS.forEach(([g, name], i) => {
      const y = TOP + 36 + i * 62, lv = st.upgrades[g], cost = upgradeCost(g, lv);
      this.add(this.scene.add.graphics()).fillStyle(GRADE_COLOR[g === 'random' ? 'randomOnly' : g], 1).fillCircle(40, y, 10);
      this.txt(64, y, `${name}  Lv ${lv}  (공격력 +${lv * UPGRADE[g].atkPct}%)`, 24).setOrigin(0, 0.5);
      this.btn(600, y, 200, 56, `강화 ${cost}금`, () => upgrade(st, g), st.gold >= cost, 22);
    });
  }

  // ---- 조합표 ----
  private book() {
    const st = this.scene.st;
    BOOK_GRADES.forEach((g, i) => this.btn(76 + i * 142, TOP + 28, 134, 50, gradeName(g), () => { this.bookGrade = g; this.bookPick = null; }, true, 22)
      .t.setColor(g === this.bookGrade ? '#ffd76a' : INK));
    if (!this.bookPick) {
      const list = Object.values(UNITS).filter(u => u.grade === this.bookGrade);
      list.forEach((u, k) => {
        const x = 124 + (k % 3) * 236, y = TOP + 92 + Math.floor(k / 3) * 54;
        this.btn(x, y, 226, 48, `${this.nameOf(u.id)}${canCraft(st, u.id) ? ' ✓' : ''}`, () => { this.bookPick = u.id; }, true, 20);
      });
      return;
    }
    const target = UNITS[this.bookPick];
    const r = recipeFor(target.id)!;
    this.btn(76, TOP + 92, 120, 48, '◀ 목록', () => { this.bookPick = null; }, true, 20);
    if (!isKnown(target.id, this.dex)) {
      this.txt(150, TOP + 92, '??? 아직 찾지 못한 조합', 26, '#6f6680').setOrigin(0, 0.5);
      return;
    }
    this.txt(150, TOP + 92, `${target.name}${r.wood ? `  (목재 ${r.wood})` : ''}`, 26, '#ffd76a').setOrigin(0, 0.5);
    this.btn(610, TOP + 92, 180, 52, '조합', () => { this.showGot(craft(st, target.id)); }, canCraft(st, target.id), 24);
    const rows: [number, MissNode][] = [];
    const walk = (n: MissNode, depth: number) => { rows.push([depth, n]); for (const c of n.children) walk(c, depth + 1); };
    for (const c of missing(st, target.id).children) walk(c, 0);
    rows.slice(0, 9).forEach(([depth, n], i) => {
      const d: UnitDef = UNITS[n.def];
      this.txt(40 + depth * 36, TOP + 140 + i * 26, `${n.have ? '●' : '○'} ${this.nameOf(d.id)} (${gradeName(d.grade)})`, 20, n.have ? INK : '#6f6680');
    });
    if (rows.length > 9) this.txt(40, TOP + 140 + 9 * 26, `… 외 ${rows.length - 9}`, 18, '#6f6680');
  }
}
