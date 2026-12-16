# fantasy_defense_261216

- JIRA: 없음 (취미)
- 목적: 원랜디(원피스 랜덤 디펜스, 워크래프트 3 유즈맵)의 시스템을 거의 다 가져와 판타지 캐릭터로 바꾼 폰 웹 랜덤 디펜스. 혼자 하는 판만.
- 현재 상태: 2a단계(스토리·곁가지) 배포 (2026-12-16, 미룬 작은 것 5개는 HISTORY) https://yongbard.github.io/fantasy-defense/ (공개 레포 yongbard/fantasy-defense, main push 시 Actions 가 시험·빌드·배포). 1 ~ 40라운드, 유닛 81종(흔함 ~ 전설 + 랜덤전용 6·히든 8), 위습 6종·물품 지원·도박·조합·강화·보관함·이어 하기, 스토리 13(스토리 칸 6)·크립(칸 2)·퇴치 과제 6·현상금 3·탐색, 판 밖 도감. 폰 확인 전. 다음: 2b(미션·아이템·항법·희귀 리롤·환전소·비공정).

## 데이터

- 원랜디 조사 근거: ordr.kr 가이드·패치노트(2.300 ~ 2.323), 디시 초보 공략 2개, 에펨 가이드(2017). 요약은 설계 문서 1절과 conversations/2026-12-16.md.

## 모델(출처)

없음

## 폴더 구조

```
fantasy_defense_261216/
├── README.md, HISTORY.md
├── package.json, tsconfig.json, vite.config.ts   Phaser 4 + Vite + vitest
├── .github/workflows/pages.yml   main push → 시험·빌드 → GitHub Pages
├── docs/
│   ├── 2026-12-16-design.md        전체 설계 (단계 1 ~ 4)
│   ├── 2026-12-16-phase1-plan.md   1단계 구현 계획
│   ├── 2026-12-16-phase2a-design.md  2a 설계 (스토리·크립·과제·탐색·히든)
│   └── 2026-12-16-phase2a-plan.md    2a 구현 계획
├── results/
│   ├── 2026-12-16-phase1-balance.md   1단계 봇 50판 밸런스 표
│   └── 2026-12-16-phase2a-balance.md  2a 봇 50판 밸런스 표
├── src/
│   ├── index.html, main.ts, style.css   시작점 (720×1280 세로, ?perf=1 성능 시험 판)
│   ├── core/                 판 계산 (Phaser 모름), 시험은 같은 폴더 *.test.ts
│   │   ├── types.ts          모든 타입
│   │   ├── rng.ts            시드 난수 (상태가 판과 함께 저장됨)
│   │   ├── state.ts          새 판, 칸 30·보관함·스토리 칸 6·크립 칸 2, 넣기·옮기기·팔기
│   │   ├── craft.ts          조합, 조합 도우미(만들 수 있는 것·재료 나무)
│   │   ├── economy.ts        위습, 물품 지원, 돈 도박·졸업, 유닛 도박, 강화
│   │   ├── combat.ts         피해 공식(워크래프트 3 방어), 오라 합, 이감 속도
│   │   ├── path.ts           네모 길 위치(반시계), 칸 위치
│   │   ├── world.ts          한 틱(0.05초): 몹 나옴·이동·공격·스킬·라운드·보스·승패
│   │   ├── clock.ts          실제 프레임 → 틱 수 (한 프레임 0.25초까지)
│   │   ├── story.ts          스토리 건물·크립 치기, 보상, 10번 고르기
│   │   ├── tasks.ts          퇴치 과제·현상금(과제 보스), 탐색
│   │   └── save.ts           기기 저장소 저장(v2)·불러오기, 판 밖 도감
│   ├── data/
│   │   ├── units.ts          유닛 81종(히든 8·랜덤전용 6 포함)과 조합식, 날기·순간이동 표시, 등급 이름·색
│   │   ├── economy.ts        시작값, 판매, 위습·도박·물품·강화 값
│   │   ├── waves.ts          라운드·몹·보스 값
│   │   ├── stories.ts        스토리 13, 10번 고르기, 스토리 패배, 크립
│   │   ├── tasks.ts          퇴치 과제 6, 현상금 3, 탐색
│   │   └── layout.ts         화면 좌표 (길, 칸)
│   ├── game/
│   │   ├── TitleScene.ts     새 판 / 이어 하기
│   │   ├── GameScene.ts      판 화면: 길·칸·몹·유닛·HUD·끌기·결과 창
│   │   ├── panels.ts         아래 패널 7탭: 보관함·위습·도박·강화·조합표·스토리·과제, 유닛 정보
│   │   └── draw.ts           글자·단추·유닛 배지 그리기
│   └── tools/
│       ├── bot.ts            밸런스용 자동 플레이
│       ├── sim.ts            봇으로 판 N 개 돌려 표 출력
│       └── sim.mjs           sim.ts 를 Vite 로 불러 돌리는 실행기
└── conversations/            대화 기록
```

## 실행

```
npm install
npm run dev          개발 서버 (같은 와이파이의 폰에서 http://{PC IP}:5173)
npm test             시험 (vitest)
npm run typecheck
npm run sim -- 50    봇 50판 밸런스 표
npm run build        dist/ 에 배포 파일
```

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\fantasy_defense_261216
- 서버: 없음
- 배포: https://yongbard.github.io/fantasy-defense/ (레포 yongbard/fantasy-defense)
