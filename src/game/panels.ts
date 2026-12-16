import Phaser from 'phaser';
import { canCraft, craft, missing, recipeFor, recipesUsing, type MissNode } from '../core/craft';
import { buySupply, moneyGamble, unitAtk, unitGamble, upgrade, upgradeCost, useHighRoll, useWisp } from '../core/economy';
import { sellUnit, unitAt } from '../core/state';
import type { Grade, Loc, Skill, UnitDef, UnitInst, UpgradeGroup } from '../core/types';
import { COMMON_PER_WOOD, GRADUATE_WINS, MONEY_GAMBLE, MONEY_GAMBLE_CD, SELL_GOLD, SUPPLY, UNIT_GAMBLE, UPGRADE, type Tier } from '../data/economy';
import { GRADE_COLOR, GRADE_NAME, GRADE_ORDER, UNITS } from '../data/units';
import { button, INK, text, unitBadge } from './draw';
import type { GameScene } from './GameScene';

type Tab = 'storage' | 'wisp' | 'gamble' | 'upgrade' | 'book' | 'info';
const TOP = 805, BOTTOM = 1180; // 내용 칸
const TIER_NAME: Record<Tier, string> = { low: '하급', mid: '중급', high: '고급' };
const DMG_NAME = { phys: '물리', magic: '마법', blast: '폭발' } as const;
const GROUPS: [UpgradeGroup, string][] = [['common', '흔함'], ['uncommon', '안흔함'], ['special', '특별·특수'], ['rare', '희귀'], ['random', '랜덤전용'], ['legend', '전설']];
const BOOK_GRADES: Grade[] = ['uncommon', 'special', 'rare', 'legend'];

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

  constructor(private scene: GameScene) {
    const tabs: [Tab, string][] = [['storage', '보관함'], ['wisp', '위습'], ['gamble', '도박'], ['upgrade', '강화'], ['book', '조합표']];
    tabs.forEach(([t, label], i) => button(scene, 76 + i * 142, 1232, 134, 70, label, () => this.open(t), 26));
    scene.add.graphics().lineStyle(2, 0x3a3150, 1).lineBetween(0, 795, 720, 795);
    scene.onSelect = loc => { if (loc) { this.back = this.tab === 'info' ? this.back : this.tab; this.tab = 'info'; } else if (this.tab === 'info') this.tab = this.back; this.rebuild(); };
    scene.dropTarget = (x, y) => (y > 795 && (this.tab === 'storage' || y > 1190) ? { at: 'storage', i: scene.st.storage.length } : null);
    scene.onTick = () => this.tick();
    this.rebuild();
  }

  private open(t: Tab) {
    this.tab = t;
    this.note = '';
    if (this.scene.selected) { this.scene.selected = null; }
    this.rebuild();
  }

  // 상태가 바뀌었을 때만, 0.25초에 한 번까지 다시 그린다
  private tick() {
    const st = this.scene.st;
    const sig = [this.tab, Math.floor(st.gold), st.wood, st.wisps, st.highRolls, st.midOpen, st.gambleWins, st.moneyCd > 0, Object.values(st.upgrades).join(),
      st.field.map(u => u?.uid ?? 0).join(), st.storage.map(u => u.uid).join(), JSON.stringify(this.scene.selected)].join('|');
    if (sig === this.sig || this.scene.time.now - this.lastBuild < 250) return;
    this.rebuild();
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
    this.sig = [this.tab, Math.floor(st.gold), st.wood, st.wisps, st.highRolls, st.midOpen, st.gambleWins, st.moneyCd > 0, Object.values(st.upgrades).join(),
      st.field.map(u => u?.uid ?? 0).join(), st.storage.map(u => u.uid).join(), JSON.stringify(this.scene.selected)].join('|');
    if (this.tab === 'info') this.info();
    else if (this.tab === 'storage') this.storage();
    else if (this.tab === 'wisp') this.wisp();
    else if (this.tab === 'gamble') this.gamble();
    else if (this.tab === 'upgrade') this.upgrades();
    else this.book();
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
    this.txt(105, TOP + 58, `${gradeName(d.grade)} · ${DMG_NAME[d.dmg]} · 공격 ${Math.round(unitAtk(st, d))} / ${d.interval}초 · 사거리 ${d.range}`, 20, '#b8a9d9');
    const lines: string[] = [];
    const aura = [d.armorAura && `방깎 ${d.armorAura}`, d.slowAura && `이감 ${d.slowAura}`, d.atkAura && `공격력 +${d.atkAura}%`, d.aspdAura && `공속 +${d.aspdAura}%`].filter(Boolean);
    if (aura.length) lines.push(`오라: ${aura.join(', ')}`);
    if (d.splash) lines.push(`범위 공격 ${d.splash}`);
    for (const s of d.skills) lines.push(skillText(s));
    lines.forEach((l, i) => this.txt(24, TOP + 100 + i * 30, l, 22));
    let y = TOP + 110 + lines.length * 30;

    const sell = d.grade === 'common' ? `목재 1/${COMMON_PER_WOOD}` : `금 ${SELL_GOLD[d.grade]}`;
    this.btn(620, TOP + 40, 170, 60, `팔기 (${sell})`, () => { sellUnit(st, loc!); this.scene.select(null); }, true, 20);

    const makes = recipesUsing(d.id);
    const ready = makes.filter(r => canCraft(st, r.out));
    if (ready.length) {
      this.txt(24, y, '지금 만들 수 있음', 22, '#ffd76a');
      y += 34;
      ready.slice(0, 6).forEach((r, i) => {
        this.btn(24 + 113 + (i % 3) * 230, y + 30 + Math.floor(i / 3) * 68, 220, 60, `${UNITS[r.out].name}${r.wood ? ` (목재 ${r.wood})` : ''}`,
          () => { this.showGot(craft(st, r.out)); this.scene.select(null); }, true, 20);
      });
      y += 30 + Math.ceil(Math.min(6, ready.length) / 3) * 68;
    }
    if (makes.length && y < BOTTOM - 30) {
      this.txt(24, y, `재료로 쓰이는 곳: ${makes.map(r => UNITS[r.out].name).join(', ')}`, 20, '#9a8fb3').setWordWrapWidth(670);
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
    this.btn(360, TOP + 110, 420, 120, `위습 넣기 (${st.wisps})`, () => this.showGot(useWisp(st)), st.wisps > 0, 34);
    this.txt(360, TOP + 215, '랜덤 위습: 흔함 70% · 안흔함 25% · 특별함 5%', 20, '#9a8fb3').setOrigin(0.5);
    this.txt(360, TOP + 250, '라운드마다 1개씩 들어옵니다', 20, '#9a8fb3').setOrigin(0.5);
    if (this.note) this.txt(360, TOP + 310, `얻음: ${this.note}`, 26, '#ffd76a').setOrigin(0.5);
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
    BOOK_GRADES.forEach((g, i) => this.btn(94 + i * 176, TOP + 28, 166, 50, gradeName(g), () => { this.bookGrade = g; this.bookPick = null; }, true, 22)
      .t.setColor(g === this.bookGrade ? '#ffd76a' : INK));
    if (!this.bookPick) {
      const list = Object.values(UNITS).filter(u => u.grade === this.bookGrade);
      list.forEach((u, k) => {
        const x = 124 + (k % 3) * 236, y = TOP + 92 + Math.floor(k / 3) * 54;
        this.btn(x, y, 226, 48, `${u.name}${canCraft(st, u.id) ? ' ✓' : ''}`, () => { this.bookPick = u.id; }, true, 20);
      });
      return;
    }
    const target = UNITS[this.bookPick];
    const r = recipeFor(target.id)!;
    this.btn(76, TOP + 92, 120, 48, '◀ 목록', () => { this.bookPick = null; }, true, 20);
    this.txt(150, TOP + 92, `${target.name}${r.wood ? `  (목재 ${r.wood})` : ''}`, 26, '#ffd76a').setOrigin(0, 0.5);
    this.btn(610, TOP + 92, 180, 52, '조합', () => { this.showGot(craft(st, target.id)); }, canCraft(st, target.id), 24);
    const rows: [number, MissNode][] = [];
    const walk = (n: MissNode, depth: number) => { rows.push([depth, n]); for (const c of n.children) walk(c, depth + 1); };
    for (const c of missing(st, target.id).children) walk(c, 0);
    rows.slice(0, 9).forEach(([depth, n], i) => {
      const d: UnitDef = UNITS[n.def];
      this.txt(40 + depth * 36, TOP + 140 + i * 26, `${n.have ? '●' : '○'} ${d.name} (${gradeName(d.grade)})`, 20, n.have ? INK : '#6f6680');
    });
    if (rows.length > 9) this.txt(40, TOP + 140 + 9 * 26, `… 외 ${rows.length - 9}`, 18, '#6f6680');
  }
}
