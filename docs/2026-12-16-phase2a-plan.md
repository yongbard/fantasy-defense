# 2a단계 스토리와 곁가지 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**목표:** 1단계 판에 스토리 13개(스토리 칸 6), 크립(크립 칸 2), 퇴치 과제 6, 현상금 3, 탐색, 위습 종류, 히든 8·랜덤전용 6 유닛, 판 밖 도감을 더하고, 봇으로 밸런스를 다시 맞춰 배포한다.

**구조:** 1단계와 같다. 새 판 계산은 src/core/story.ts(스토리·크립·보상)와 src/core/tasks.ts(과제·현상금·탐색)에 두고 world.step 이 부른다. 상태 모양이 바뀌어 저장 버전을 2로 올린다. 도감은 판 밖 저장 키에 따로 둔다.

**기술:** Phaser 4, TypeScript, Vite, vitest (1단계 그대로)

**설계:** docs/2026-12-16-phase2a-design.md (전체 설계 docs/2026-12-16-design.md)

## 전체 제약

- 1단계 전체 제약 그대로(docs/2026-12-16-phase1-plan.md): 고정 틱 0.05초, 시드 난수만, 숫자는 src/data, 화면 글 한국어, 원랜디 이름 금지, 무료 그림만.
- 스토리 칸 6, 크립 칸 2. 크립 칸에는 tags 에 'fly' 나 'blink' 가 있는 유닛만.
- 오라는 라인 칸(field)에 있을 때만. 스토리·크립 피해 = hitDamage(unitAtk × (1 + 칸 오라 atkPct/100), dmg, 방어, 마저). 방깎 오라 없음. 스킬은 damage 만(배수, 범위 무시).
- 스토리 패배: 40라운드 시작(40라운드 보스가 나올 때) storyIdx < 11 이면 lost / story.
- 과제 보스는 라인 몹 수에 세지 않는다. 라운드 보스 > 과제 보스 > 길에서 가장 앞선 몹 순서로 노린다.
- 퇴치 과제 60초, 현상금 90초, 한 번에 과제 하나, 라운드 보스가 있을 때는 시작 불가. 퇴치 과제 실패 → 다음 2라운드 라운드 위습 없음.
- 탐색: 10라운드 보스 뒤 열림(midOpen), 쿨 40초, 랜덤 위습 50 / 안흔함 위습 50.
- 저장 v: 2. 도감 키 fantasy-defense-dex 는 어떤 경우에도 지우지 않는다.
- push 는 묻지 않고 한다(이 프로젝트).

## 검토 초점

1. 1단계(v1) 저장이 남은 폰에서 2a 를 열면 이어 하기가 안 뜨고 멈추지도 않아야 한다. → 작업 6 시험 "v1 저장은 null"
2. 크립 칸에 표시 없는 유닛을 끌어 놓거나, 크립 칸의 유닛과 표시 없는 칸 유닛을 자리 바꾸려 하면 아무 일도 없어야 한다. → 작업 2 시험
3. 스토리를 깨는 틱에 남은 피해가 다음 지역으로 넘어가지 않고, 13번까지 다 깬 뒤에는 스토리 칸 유닛이 아무것도 치지 않아야 한다(멈춤·오류 없음). → 작업 4 시험
4. 과제 보스와 라운드 보스가 같이 있을 때 라운드 보스를 먼저 치고, 과제 보스가 죽어도 라운드가 넘어가지 않아야 한다. → 작업 5 시험
5. 새 판을 시작해도 도감(찾은 히든)이 남아야 한다. → 작업 6 시험

---

## 파일 구조 (바뀌는 것만)

```
src/core/types.ts     Grade·Loc·GameState·Mob·Fx·UnitDef 확장, Reward·WispKind
src/core/state.ts     스토리·크립 자리, 크립 표시 규칙, v2 새 판
src/core/craft.ts     재료 순서(보관함 → 크립 → 스토리 → 칸), isKnown
src/core/economy.ts   위습 종류, 랜덤전용 표, 강화 묶음
src/core/story.ts     (새) 스토리·크립 틱, 보상 주기, 10번 고르기
src/core/tasks.ts     (새) 퇴치 과제·현상금 시작·틱, 탐색
src/core/world.ts     위 둘을 부름, 노림 순서, 위습 벌칙, 스토리 패배
src/core/save.ts      v2, 깊은 검사, 도감
src/data/units.ts     히든 8, 랜덤전용 6, tags
src/data/economy.ts   위습 표, 도박 표, 강화·판매 값
src/data/stories.ts   (새) 스토리 13, 크립, 10번 고르기
src/data/tasks.ts     (새) 퇴치 과제 6, 현상금 3, 탐색
src/tools/bot.ts      새 시스템 쓰기
src/game/panels.ts    단추 7, 스토리·과제 탭, 위습 종류, 히든 ???
src/game/GameScene.ts 과제 보스 그림·HUD, 알림, 끄는 중 탭 바꾸기, 도감 맞추기, 미룬 작은 것
```

---

### Task 1: 새 등급·표시와 유닛 14종

**파일:** 고치기 src/core/types.ts, src/data/units.ts, src/data/economy.ts(SELL_GOLD·UPGRADE 키), src/core/economy.ts(upgradeGroup). 시험 src/data/units.test.ts, src/core/economy.test.ts

**인터페이스:**
- 만듦:

```ts
export type Grade = 'common' | 'uncommon' | 'special' | 'unique' | 'rare' | 'randomOnly' | 'legend' | 'hidden';
export type Tag = 'fly' | 'blink';
// UnitDef 에 tags: Tag[] 추가 (U() 기본값 [])
export type UpgradeGroup = 'common' | 'uncommon' | 'special' | 'rare' | 'random' | 'legend';
// GRADE_ORDER = [common, uncommon, special, unique, rare, randomOnly, legend, hidden]
// GRADE_NAME: randomOnly '랜덤전용', hidden '히든'. GRADE_COLOR: randomOnly 0x1abc9c, hidden 0xe74c3c
// upgradeGroup: unique→special, randomOnly→random, hidden→legend
```

내용 규칙:
- 랜덤전용 6종: 조합식 없음. 세기는 희귀(atk 200 ~ 300급)와 전설 사이(400 ~ 600급). 작은 오라·스킬 허용.
- 히든 8종: 조합식 하나씩, 재료 2 ~ 4, 재료 등급은 special / rare / randomOnly 만, 목재 0. 6종 이상에 randomOnly 재료가 들어가지 않게 한다(랜덤전용이 드물어서). 세기는 전설급, 각자 뚜렷한 역할(방깎 큰 오라, 이감 큰 오라, 보스딜러 등).
- tags: 67종 중 8종 안팎. 흔함 1(rogue: blink)과 안흔함 1 이상 포함.

- [ ] **1단계: 실패하는 시험.** units.test.ts 를 고친다.
  - "등급별 수"에 randomOnly 6, hidden 8 을 더한다.
  - "흔함·특수함 빼고 조합식이 정확히 하나"에서 randomOnly 도 0 개로 둔다.
  - 새 시험을 더한다.

```ts
test('히든 재료는 special·rare·randomOnly 만, 목재 0', () => {});
test('랜덤전용 재료가 든 히든 식은 2개 이하', () => {});
test('fly/blink 표시: 흔함 하나 이상, 안흔함 하나 이상, 전체 6~10', () => {});
test('랜덤전용은 모두 어떤 히든 식의 재료로 쓰인다', () => {});
```

  "흔함에서 모든 유닛까지 이어진다" 시험의 시작 집합에 randomOnly 를 더한다(특수함처럼).
  economy.test 에 다음을 더한다.

```ts
test('강화 묶음: hidden 은 legend, randomOnly 는 random', () => {});
```

- [ ] **2단계:** npx vitest run → 새 시험 실패 확인
- [ ] **3단계:** 구현. 기존 66종 정의에 tags 를 붙인다. SELL_GOLD 에 randomOnly 500, hidden 1000 을 더하고, UPGRADE 에 random { base 600, step 400, atkPct 10 } 을 더한다.
- [ ] **4단계:** npx vitest run · npm run typecheck 통과 (panels 의 GROUPS 는 작업 9 에서 고침. 타입 오류가 나면 Record 키만 채운다)
- [ ] **5단계:** 커밋 "2a-1: 히든 8·랜덤전용 6, 날기·순간이동 표시"

---

### Task 2: 스토리·크립 자리

**파일:** 고치기 src/core/types.ts, src/core/state.ts, src/core/craft.ts, src/data/layout.ts. 시험 src/core/state.test.ts, src/core/craft.test.ts

**인터페이스:**
- 만듦:

```ts
export type Loc = { at: 'field' | 'storage' | 'story' | 'creep'; i: number };
// GameState 추가: story: (UnitInst | null)[] (STORY_SLOTS=6), creep: (UnitInst | null)[] (CREEP_SLOTS=2)
// layout.ts: export const STORY_SLOTS = 6, CREEP_SLOTS = 2;
export function canStand(def: string, loc: Loc): boolean   // creep 이면 tags 에 fly·blink 필요, 나머지는 true
// moveUnit: 옮긴 뒤 두 유닛이 모두 canStand 를 만족할 때만 옮김(아니면 아무것도 안 함)
// removeUnit: story·creep 도 찾음
export function isKnown(def: string, dex: ReadonlySet<string>): boolean  // hidden 이 아니면 true, hidden 이면 dex 에 있을 때
// craft.pickMats 순서: 보관함 → 크립 → 스토리 → 칸(뒤 번호부터)
```

- [ ] **1단계: 실패하는 시험**

```ts
test('표시 없는 유닛은 크립 칸에 못 간다, 표시 있으면 간다', () => {});
test('크립 칸의 도적과 칸의 검사는 자리 바꾸기가 안 된다', () => {});
test('스토리 칸 ↔ 칸 ↔ 보관함 옮기기, 팔기도 된다', () => {});
test('조합 재료는 보관함 → 크립 → 스토리 → 칸 순서로 가져온다', () => {});
test('isKnown: 히든은 도감에 있을 때만', () => {});
```

- [ ] **2단계:** 실패 확인 → **3단계:** 구현 → **4단계:** 전체 시험 · 타입 검사 통과 → **5단계:** 커밋 "2a-2: 스토리·크립 자리"

---

### Task 3: 위습 종류와 표

**파일:** 고치기 src/core/types.ts, src/core/state.ts(newGame), src/data/economy.ts, src/core/economy.ts. 시험 src/core/economy.test.ts

**인터페이스:**
- 만듦:

```ts
export type WispKind = 'random' | 'commonPick' | 'uncommon' | 'special' | 'rare' | 'legend';
// GameState 추가: extraWisps: Record<Exclude<WispKind, 'random'>, number>  (랜덤 위습은 기존 wisps)
// data/economy.ts:
// WISP_TABLE = [['common',70],['uncommon',25],['special',5],['randomOnly',0.5]]
// UNIT_GAMBLE.mid.table = [['special',78],['rare',20],['randomOnly',2]]
// UNIT_GAMBLE.high.table = [['rare',97],['unique',1],['randomOnly',2]]
// RARE_WISP_TABLE = [['rare',99],['unique',1]]
export function useExtraWisp(st: GameState, kind: Exclude<WispKind, 'random'>, pick?: string): UnitInst | null
// commonPick 은 pick 이 흔함 id 여야 함(아니면 null, 개수 그대로). 나머지는 그 등급 무작위(rare 는 RARE_WISP_TABLE)
export function giveWisp(st: GameState, kind: WispKind, n: number): void
```

- [ ] **1단계: 실패하는 시험**

```ts
test('흔함 선택 위습은 고른 흔함을 준다, 흔함이 아니면 null 이고 개수 그대로', () => {});
test('전설 위습은 전설, 개수 없으면 null', () => {});
test('랜덤 위습 20만 번 중 랜덤전용 0.3 ~ 0.7%', () => {});
test('giveWisp random 은 wisps 를, 나머지는 extraWisps 를 늘린다', () => {});
```

- [ ] **2단계 ~ 5단계:** 실패 확인 → 구현 → 통과 → 커밋 "2a-3: 위습 종류"

---

### Task 4: 스토리와 크립

**파일:** 만들기 src/data/stories.ts, src/core/story.ts. 고치기 src/core/types.ts, src/core/state.ts, src/core/world.ts. 시험 src/core/story.test.ts

**인터페이스:**
- 씀: giveWisp, useHighRoll 이 쓰는 고급 생성(highRolls), addUnit, hitDamage, unitAtk, auras
- 만듦:

```ts
// types.ts
export type Reward =
  | { k: 'gold'; n: number } | { k: 'wood'; n: number } | { k: 'wisp'; w: WispKind; n: number }
  | { k: 'highRoll'; n: number } | { k: 'units'; grade: Grade; n: number } | { k: 'choice' };
// GameState 추가: storyIdx: number (0..13, 13 이면 다 깸), storyHp: number,
//   creepTier: number (지금 크립 0,1,2 그다음은 2 되풀이), creepKills: number, creepHp: number, creepWait: number,
//   storyChoice: boolean (10번 고르기 대기)
// lostBy 에 'story' 추가. Fx 에 { k: 'story'; idx: number } | { k: 'creep'; tier: number }
// data/stories.ts
export interface StoryDef { name: string; hp: number; armor: number; mres: number; bonusRound: number; rewards: Reward[] }
export const STORIES: StoryDef[];           // 13개, 설계 5.2 표 (10번 rewards 에 { k: 'choice' })
export const STORY_CHOICE: Reward[][];      // [[gold 3000, wood 6], [wisp legend 1]]
export const STORY_LOSS = { round: 40, need: 11 };
export const CREEP = { tiers: [{ hp, armor, mres, wood: 1 }, { ..., wood: 2 }, { ..., wood: 3 }], repeatGrow: 1.5, respawn: 15 };
// core/story.ts
export function applyReward(st: GameState, r: Reward): void
export function chooseStory(st: GameState, option: 0 | 1): void   // storyChoice 일 때만, STORY_CHOICE[option] 을 줌
export function storyTick(st: GameState, atkPct: number): void    // 스토리·크립 칸 유닛 공격, 깨면 보상·다음
```

storyTick 의 내용:
- 스토리 칸 유닛마다 cd 를 줄이고, 0 이하면 건물을 친다(스킬 damage 만, chance 는 rand). 건물 체력이 0 이하가 되면 다음을 한다.
  1. 그 틱의 나머지 피해는 버린다.
  2. rewards 를 주고, round ≤ bonusRound 면 랜덤 위습 +1.
  3. fx story 를 낸다.
  4. storyIdx+1, 다음 건물 체력.
- 13번까지 다 깨면(storyIdx === 13) 아무것도 하지 않는다.
- 크립: creepWait > 0 이면 줄이기만 한다. 아니면 크립 칸 유닛이 친다. 잡으면 목재와 fx creep, creepKills+1, creepTier = min(2, creepKills), creepWait = respawn, 다음 체력 = tier 체력 × repeatGrow^(max(0, creepKills − 2)).
- 스토리 패배는 world.startRound 에서 본다: 새 라운드가 STORY_LOSS.round 이고 storyIdx < need 면 lost / story.

- [ ] **1단계: 실패하는 시험**

```ts
test('스토리 칸 유닛이 건물을 깨면 보상과 다음 지역, 기한 안이면 위습 +1', () => {});
test('기한이 지나 깨면 보너스 위습 없음', () => {});
test('깨는 틱의 남은 피해는 다음 지역으로 안 넘어간다', () => {});
test('13번까지 다 깨면 스토리 칸 유닛은 아무것도 안 하고 오류도 없다', () => {});
test('10번을 깨면 storyChoice, chooseStory(1) 은 전설 위습 1, 두 번은 안 된다', () => {});
test('40라운드 시작에 11번을 못 깼으면 lost story, 깼으면 보스 라운드', () => {});
test('크립: 표시 유닛이 잡으면 목재, 15초 뒤 다음 단계, 3단계 뒤엔 3단계가 더 세게', () => {});
test('스토리 칸 유닛은 라인 몹을 치지 않는다', () => {});
```

- [ ] **2단계 ~ 5단계:** 실패 확인 → 구현(world.step 에서 attack 루프 뒤에 storyTick(st, a.atkPct)) → 통과 → 커밋 "2a-4: 스토리 13, 크립"

---

### Task 5: 퇴치 과제, 현상금, 탐색

**파일:** 만들기 src/data/tasks.ts, src/core/tasks.ts. 고치기 src/core/types.ts, src/core/state.ts, src/core/world.ts. 시험 src/core/tasks.test.ts, src/core/world.test.ts

**인터페이스:**
- 만듦:

```ts
// types.ts
// Mob 에 task?: string 추가 (과제 보스면 과제 id, boss 는 true)
// GameState 추가: taskDone: Record<string, 'done' | 'failed'>, activeTask: { id: string; t: number } | null,
//   noWispRounds: number, searchCd: number
// Fx 추가: { k: 'task'; id: string; ok: boolean } | { k: 'search'; w: WispKind }
// data/tasks.ts
export interface TaskDef { id: string; name: string; kind: 'hunt' | 'bounty'; open: number; last: number; hpMult: number; rewards: Reward[] }
export const TASKS: TaskDef[];   // hunt 6 (open 15, last 20/24/28/32/36/39), bounty 3 (open 20, last 39)
export const HUNT_SEC = 60, BOUNTY_SEC = 90, NO_WISP_ROUNDS = 2;
export const SEARCH = { cd: 40, table: [['random', 50], ['uncommon', 50]] as [WispKind, number][] };
// core/tasks.ts
export function canStartTask(st: GameState, id: string): boolean
// 아직 안 했고, open ≤ round ≤ last, activeTask 없음, phase 'wave'
export function startTask(st: GameState, id: string): boolean
// 과제 보스: hp = mobSpec(round).hp × hpMult, 방어·마저는 bossSpec(round), 속도 bossSpec, boss true, task id
export function taskTick(st: GameState): void       // activeTask.t 줄이고, 0 이면 몹 지우고 failed (hunt 면 noWispRounds = NO_WISP_ROUNDS)
export function taskKilled(st: GameState, m: Mob): void  // done, rewards, fx task ok
export function canSearch(st: GameState): boolean   // midOpen && searchCd <= 0
export function search(st: GameState): WispKind | null   // SEARCH.table 에서 뽑아 giveWisp, searchCd = SEARCH.cd
```

world.ts 변경:
- 노림 순서: 라운드 보스(boss && !task) → 과제 보스(task) → s 가 가장 큰 몹.
- 죽은 몹: task 가 있으면 taskKilled 를 부르고 라운드 처리를 건너뛴다. 라운드 보스만 라운드를 넘긴다.
- startRound: noWispRounds > 0 이면 하나 줄이고 위습을 주지 않는다.
- 매 틱 taskTick 을 부르고, searchCd 를 줄인다(moneyCd 와 같은 자리).
- lineCount 는 boss 를 세지 않으므로 그대로 둔다.

- [ ] **1단계: 실패하는 시험**

```ts
test('15라운드 전에는 퇴치 과제를 못 시작, 15라운드에 시작하면 과제 보스가 나온다', () => {});
test('과제 진행 중이거나 보스 라운드면 다른 과제를 못 시작', () => {});
test('과제 보스를 잡으면 보상·done, 라운드는 그대로', () => {});
test('퇴치 과제 60초 실패: 몹 사라짐, failed, 다음 2라운드 위습 없음, 3번째엔 다시 줌', () => {});
test('현상금 실패는 벌칙 없음', () => {});
test('라운드 보스와 과제 보스가 같이 있으면 라운드 보스를 먼저 친다', () => {});
test('과제 보스는 라인 몹 수에 안 센다', () => {});
test('탐색: 10라운드 보스 전엔 안 됨, 하면 위습 하나와 쿨 40초, 쿨 중엔 안 됨', () => {});
```

- [ ] **2단계 ~ 5단계:** 실패 확인 → 구현 → 통과 → 커밋 "2a-5: 퇴치 과제, 현상금, 탐색"

---

### Task 6: 저장 v2와 도감

**파일:** 고치기 src/core/save.ts, src/core/types.ts(v: 2), src/core/state.ts. 시험 src/core/save.test.ts

**인터페이스:**
- 만듦:

```ts
export const DEX_KEY = 'fantasy-defense-dex';
export function loadDex(kv: KV): Set<string>          // 없거나 깨졌으면 빈 집합 (지우지 않음)
export function addDex(kv: KV, ids: Iterable<string>): Set<string>  // 합쳐 저장, 쓰기 실패는 무시
// loadGame 검사: v === 2, field 길이 30, storage 배열, story 길이 6, creep 길이 2, upgrades 객체, rng.s 숫자, extraWisps 객체
```

- [ ] **1단계: 실패하는 시험**

```ts
test('v1 저장은 null 이고 지워진다', () => {});
test('story 가 빠진 v2 저장은 null', () => {});
test('도감은 저장을 지워도 남고, 새 판을 시작해도 남는다', () => {});
test('도감이 깨졌으면 빈 집합이고 지우지 않는다', () => {});
```

- [ ] **2단계 ~ 5단계:** 실패 확인 → 구현 → 통과 → 커밋 "2a-6: 저장 v2, 도감"

---

### Task 7: 봇과 밸런스

**파일:** 고치기 src/tools/bot.ts, src/tools/sim.ts, src/data/stories.ts·tasks.ts·waves.ts·economy.ts(숫자만). 시험 src/tools/bot.test.ts. 결과 results/2026-12-16-phase2a-balance.md

봇이 새로 할 일 (botAct 안, 기존 차례 뒤에):
- 추가 위습을 모두 쓴다. 흔함 선택 위습은 가진 수가 가장 적은 흔함을 고른다. storyChoice 면 1(전설 위습)을 고른다.
- 스토리 칸: 비어 있으면 보관함에서 power 높은 순으로 채운다. 보관함이 비었으면 칸에서 가장 약한 유닛을 옮기되, 칸에 20기 이상 남을 때만 옮긴다.
- 크립 칸: 비어 있으면 보관함 → 칸 순서로 fly·blink 유닛을 넣는다.
- 탐색은 될 때마다 한다.
- 퇴치 과제는 라인 몹이 30 아래이고 전설이 1기 이상일 때 마감이 가장 이른 것부터 시작한다. 현상금은 전설이 3기 이상일 때.

sim 출력에 다음을 더한다.
- 패배 원인에 story
- 11번째 스토리를 깬 라운드 중앙값
- 과제 성공·실패 수

- [ ] **1단계: 실패하는 시험** (bot.test 에 더함)

```ts
test('봇은 시드 1~5 에서 스토리를 3개 이상 깬다', () => {});
```

- [ ] **2단계:** 실패 확인 → **3단계:** 봇 구현 → **4단계:** 시험 통과
- [ ] **5단계: 숫자 맞추기.** npm run sim -- 50. 목표(설계 8절)는 다음과 같다. 스토리·크립·과제의 hp 와 보상, waves 값만 고친다.
  - 승 10 ~ 30%
  - 라인·보스·스토리 패배가 모두 나옴
  - 11번째 스토리 중앙값 32 ~ 39
  - 첫 전설 15 안팎
- [ ] **6단계:** 결과를 results/2026-12-16-phase2a-balance.md 로 남긴다 → 커밋 "2a-7: 봇, 밸런스"

---

### Task 8: 화면 — 단추 7, 스토리 탭, 끌기

**파일:** 고치기 src/game/panels.ts, src/game/GameScene.ts

- 아래 단추 줄: [보관함][위습][도박][강화][조합표][스토리][과제]. 중심 x = 52 + i × 102.67, 폭 98, 글자 22.
- 스토리 탭(설계 6절)
  - 지역 번호·이름
  - 체력 막대(가로 600)와 "남은 체력 / 최대"
  - "보너스 {bonusRound}R 까지" (지났으면 흐림)
  - 보상 한 줄
  - 스토리 칸 6(배지 64, 한 줄)
  - 크립 칸: "크립 {단계}단계" 체력 막대 또는 "다음 크립 {초}초", 칸 2(배지 64). 표시 없는 유닛을 끌고 있으면 크립 칸을 빨갛게 테두리한다.
  - storyChoice 면 맨 위에 고르기 단추 둘 [금 3000 + 목재 6] [전설 위습 1]
  - 다 깨면 "모든 지역을 깼습니다"
- 놓을 곳: dropTarget 이 스토리 탭일 때 스토리 칸·크립 칸 자리를 돌려준다. canStand 가 거짓이면 moveUnit 이 무시한다.
- 끄는 중 탭 바꾸기: GameScene 에 onDragOver(x, y) 훅을 더한다. 끄는 동안 [스토리]나 [보관함] 단추 위에 0.3초 머물면 그 탭을 연다.
- 스토리·크립 칸 배지를 누르면 유닛 정보, 끌면 startDrag({ at: 'story' | 'creep', i }).
- fx story → 가운데에 "{이름} 격파!" 1.2초. fx creep → "+목재 {n}" 떠오름.

- [ ] **1단계:** 구현 → **2단계:** 타입 검사·시험 통과 → **3단계:** Chrome 에서 확인한다.
  - 보관함 → (스토리 단추 위에 머묾) → 스토리 칸
  - 크립 칸에 표시 없는 유닛은 안 들어감
  - 1번 스토리를 깨면 알림과 보상
- [ ] **4단계:** 커밋 "2a-8: 스토리 탭, 단추 7"

---

### Task 9: 화면 — 과제 탭, 위습 종류, 히든 ???, HUD, 미룬 것

**파일:** 고치기 src/game/panels.ts, src/game/GameScene.ts, src/game/TitleScene.ts

- 과제 탭
  - 맨 위 [탐색 (쿨 {초})]. canSearch 일 때만 누를 수 있고, 잠겼으면 "10라운드 보스 뒤"를 보인다.
  - 퇴치 과제 6줄: 이름 · "~{last}R" · 보상 짧게 · [시작] / 완료 / 실패 / 잠김
  - 현상금 3줄: 같은 모양
  - 진행 중이면 맨 위에 "진행 중: {이름} {초}초"
- 위습 탭
  - 랜덤 위습은 큰 단추로 그대로 둔다.
  - 그 아래 종류별 줄: 흔함 선택 / 안흔함 / 특별함 / 희귀 / 전설, 각 개수와 [넣기]
  - 흔함 선택의 [넣기]는 흔함 9종 단추 격자를 띄운다. 고르면 useExtraWisp(st, 'commonPick', id)
- 조합표: 등급 탭에 히든을 더한다(안흔함·특별함·희귀함·전설·히든). 히든 중 isKnown 이 거짓이면 "???" 단추로 보이고, 누르면 "아직 찾지 못한 조합"만 보인다.
- 유닛 정보: "지금 만들 수 있음"에서 모르는 히든은 "??? (새 조합)"으로 보인다. "재료로 쓰이는 곳"에서도 모르는 히든은 ??? 로 보인다.
- 도감: GameScene 이 프레임마다 st.seen 길이가 바뀌면 addDex(localStorage, st.seen) 를 부르고, panels 에 dex 를 넘긴다. TitleScene 은 바꾸지 않는다.
- 과제 보스 그림: 금색 테두리 원(반지름 22)과 체력 막대. HUD 시간 칸에 과제가 있으면 "과제 {초}" 를 함께 보인다(보스 시계가 우선).
- 결과 창: lostBy story → "스토리를 막지 못했습니다".
- 미룬 것을 고친다.
  - init 에서 lastSpeed = 1
  - HUD 남은 초를 ROUND_SEC − roundT 로
  - 유닛 정보 둘째 줄 setWordWrapWidth(420)

- [ ] **1단계:** 구현 → **2단계:** 타입 검사·시험 통과 → **3단계:** Chrome 에서 확인한다.
  - 과제 시작 → 금색 보스 → 잡으면 보상
  - 탐색
  - 흔함 선택 위습 고르기
  - 히든 ??? → 재료를 넣어 주고 "??? (새 조합)" → 만든 뒤 이름이 보임 → 새 판에서도 보임
- [ ] **4단계:** 커밋 "2a-9: 과제 탭, 위습 종류, 히든 도감"

---

### Task 10: 마무리 — 브라우저 한 판, 기록, 배포

- [ ] **1단계:** 브라우저 판에서 봇으로 40라운드까지 돌린다(1단계 작업 12 와 같은 방법). 오류가 없어야 하고, 프레임당 시간을 적는다.
- [ ] **2단계:** npm run build. README(현재 상태·폴더 구조·실행), HISTORY, 대화 요약을 고친다.
- [ ] **3단계:** 커밋 "2a 마무리", main 에 합친 뒤 push 한다(묻지 않음). Actions 성공과 사이트 열림을 확인한다.
