// 밸런스용 단순 자동 플레이. 사람보다 서툴다고 보고 숫자를 맞춘다
import { craft, craftableNow } from '../core/craft';
import { buySupply, moneyGamble, unitGamble, upgrade, upgradeCost, upgradeGroup, useExtraWisp, useHighRoll, useWisp } from '../core/economy';
import { moveUnit, newGame, sellUnit } from '../core/state';
import { chooseStory } from '../core/story';
import { canSearch, canStartTask, search, startTask } from '../core/tasks';
import type { ExtraWisp, Grade, GameState, Loc, UnitInst, UpgradeGroup } from '../core/types';
import { step } from '../core/world';
import { TASKS } from '../data/tasks';
import { GRADE_ORDER, UNITS } from '../data/units';

const power = (u: UnitInst) => UNITS[u.def].atk / UNITS[u.def].interval;
const owned = (st: GameState) => [...st.field, ...st.storage, ...st.story, ...st.creep].filter((u): u is UnitInst => u !== null);
const isTop = (g: Grade) => g === 'legend' || g === 'hidden';
const EXTRA: ExtraWisp[] = ['uncommon', 'special', 'rare', 'legend'];
const FIELD_KEEP = 12; // 칸에서 스토리·크립으로 빼더라도 이만큼은 남긴다

export function botAct(st: GameState): void {
  while (useWisp(st));
  for (const k of EXTRA) while (useExtraWisp(st, k));
  while (st.extraWisps.commonPick > 0) {
    // 가진 수가 가장 적은 흔함을 고른다
    const commons = Object.values(UNITS).filter(u => u.grade === 'common');
    const n = (id: string) => owned(st).filter(u => u.def === id).length;
    useExtraWisp(st, 'commonPick', commons.reduce((b, u) => (n(u.id) < n(b.id) ? u : b)).id);
  }
  if (st.storyChoice) chooseStory(st, 1);
  for (let r = craftableNow(st)[0]; r; r = craftableNow(st)[0]) craft(st, r.out);
  for (let i = 0; i < 2 && st.gold >= 150; i++) buySupply(st);
  if (st.gold >= 50) moneyGamble(st, 'low');
  while (useHighRoll(st));
  // 목재 3 은 전설 조합용으로 남긴다
  if (st.wood >= 6) unitGamble(st, 'high');
  else if (st.wood >= 5 && st.midOpen) unitGamble(st, 'mid');
  else if (st.wood >= 4) unitGamble(st, 'low');
  // 가장 많이 가진 등급 묶음을 강화 (골드 300 은 남김)
  const count = new Map<UpgradeGroup, number>();
  for (const u of owned(st)) { const g = upgradeGroup(UNITS[u.def].grade); count.set(g, (count.get(g) ?? 0) + 1); }
  const top = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) while (st.gold - upgradeCost(top, st.upgrades[top]) >= 300 && upgrade(st, top));
  // 칸: 빈 칸을 채우고, 보관함에 더 센 유닛이 있으면 가장 약한 칸 유닛과 바꾼다
  for (;;) {
    if (st.storage.length === 0) break;
    const si = st.storage.reduce((b, u, i) => (power(u) > power(st.storage[b]) ? i : b), 0);
    const empty = st.field.indexOf(null);
    if (empty >= 0) { moveUnit(st, { at: 'storage', i: si }, { at: 'field', i: empty }); continue; }
    const fi = st.field.reduce((b, u, i) => (power(u!) < power(st.field[b]!) ? i : b), 0);
    if (power(st.field[fi]!) >= power(st.storage[si])) break;
    moveUnit(st, { at: 'storage', i: si }, { at: 'field', i: fi });
  }
  fillSlots(st, 'creep', u => UNITS[u.def].tags.length > 0);
  storySet(st);
  // 흔함이 15 기를 넘으면 보관함 쪽부터 판다
  let commons = owned(st).filter(u => UNITS[u.def].grade === 'common').length;
  for (let i = st.storage.length - 1; i >= 0 && commons > 15; i--) {
    if (UNITS[st.storage[i].def].grade === 'common') { sellUnit(st, { at: 'storage', i }); commons--; }
  }
  if (canSearch(st)) search(st);
  const tops = owned(st).filter(u => isTop(UNITS[u.def].grade)).length;
  const line = st.mobs.filter(m => !m.boss).length;
  const open = TASKS.filter(t => canStartTask(st, t.id) && (t.kind === 'hunt' ? tops >= 1 && line < 30 : tops >= 3))
    .sort((a, b) => a.last - b.last)[0];
  if (open) startTask(st, open.id);
}

// 스토리 칸: 유닛이 16 기 이상이면 센 순서 3 ~ 8 번째를 스토리에 둔다(가장 센 둘은 라인). 그 전엔 남는 유닛으로 채운다
function storySet(st: GameState) {
  const all = [...st.field, ...st.storage, ...st.story].filter((u): u is UnitInst => u !== null).sort((a, b) => power(b) - power(a));
  if (all.length < 16) return fillSlots(st, 'story', () => true);
  const want = new Set(all.slice(2, 8).map(u => u.uid));
  for (const u of all.slice(2, 8)) {
    if (st.story.some(x => x?.uid === u.uid)) continue;
    const to = st.story.findIndex(x => !x || !want.has(x.uid));
    if (to < 0) return;
    const fi = st.field.findIndex(x => x?.uid === u.uid);
    const from: Loc = fi >= 0 ? { at: 'field', i: fi } : { at: 'storage', i: st.storage.findIndex(x => x.uid === u.uid) };
    moveUnit(st, from, { at: 'story', i: to });
  }
}

// 빈 스토리·크립 칸을 보관함의 센 유닛으로, 없으면 칸의 약한 유닛으로 채운다(칸은 FIELD_KEEP 기 남김)
function fillSlots(st: GameState, at: 'story' | 'creep', ok: (u: UnitInst) => boolean) {
  for (let i = st[at].indexOf(null); i >= 0; i = st[at].indexOf(null)) {
    const fromStorage = st.storage.map((u, j) => ({ u, j })).filter(x => ok(x.u)).sort((a, b) => power(b.u) - power(a.u))[0];
    let from: Loc | null = fromStorage ? { at: 'storage', i: fromStorage.j } : null;
    if (!from && st.field.filter(u => u).length > FIELD_KEEP) {
      const f = st.field.map((u, j) => ({ u, j })).filter((x): x is { u: UnitInst; j: number } => !!x.u && ok(x.u)).sort((a, b) => power(a.u) - power(b.u))[0];
      if (f) from = { at: 'field', i: f.j };
    }
    if (!from) return;
    moveUnit(st, from, { at, i });
  }
}

export interface SimRow { round: number; mobs: number; gold: number; wood: number; best: Grade; legends: number; stories: number }
export interface SimGame {
  round: number; result: 'won' | 'lost'; lostBy: string | null; rows: SimRow[];
  stories: number; story11: number | null; tasksOk: number; tasksFail: number;
}

export function runGame(seed: number): SimGame {
  const st = newGame(seed);
  const rows: SimRow[] = [];
  let lastRound = 0, story11: number | null = null;
  for (let t = 0; t < 400000 && st.phase !== 'won' && st.phase !== 'lost'; t++) {
    if (t % 20 === 0) botAct(st);
    step(st);
    st.fx = [];
    if (story11 === null && st.storyIdx >= 11) story11 = st.round;
    if (st.round !== lastRound) {
      lastRound = st.round;
      const us = owned(st);
      rows.push({
        round: st.round, mobs: st.mobs.length, gold: Math.round(st.gold), wood: st.wood,
        best: us.reduce<Grade>((b, u) => (GRADE_ORDER.indexOf(UNITS[u.def].grade) > GRADE_ORDER.indexOf(b) ? UNITS[u.def].grade : b), 'common'),
        legends: us.filter(u => isTop(UNITS[u.def].grade)).length, stories: st.storyIdx,
      });
    }
  }
  const done = Object.values(st.taskDone);
  return {
    round: st.round, result: st.phase === 'won' ? 'won' : 'lost', lostBy: st.lostBy, rows,
    stories: st.storyIdx, story11, tasksOk: done.filter(x => x === 'done').length, tasksFail: done.filter(x => x === 'failed').length,
  };
}
