// 봇으로 판 N 개를 돌려 라운드별 평균과 승패를 표로 낸다. 실행: npm run sim -- 50
import { runGame, type SimRow } from './bot';

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

export function main(n: number): void {
  const t0 = performance.now();
  const games = Array.from({ length: n }, (_, i) => runGame(i + 1));
  const ms = (performance.now() - t0) / n;
  const won = games.filter(g => g.result === 'won').length;
  const lost = games.filter(g => g.result === 'lost');
  const firstLegend = games.map(g => g.rows.find(r => r.legends > 0)?.round ?? 99);
  console.log(`판 ${n}  승 ${won} (${Math.round((100 * won) / n)}%)  판당 ${ms.toFixed(0)}ms`);
  console.log(`지는 라운드 중앙값 ${median(lost.map(g => g.round))}  라인 ${lost.filter(g => g.lostBy === 'line').length} / 보스 ${lost.filter(g => g.lostBy === 'boss').length} / 스토리 ${lost.filter(g => g.lostBy === 'story').length}`);
  const s11 = games.map(g => g.story11).filter((x): x is number => x !== null);
  console.log(`11번째 스토리 깬 판 ${s11.length}/${n}, 라운드 중앙값 ${median(s11)}  깬 스토리 중앙값 ${median(games.map(g => g.stories))}  과제 성공 ${games.reduce((a, g) => a + g.tasksOk, 0)} / 실패 ${games.reduce((a, g) => a + g.tasksFail, 0)}`);
  console.log(`첫 전설 라운드 중앙값 ${median(firstLegend)}`);
  console.log('라운드  살아남음  몹  골드  목재  전설수  스토리');
  for (let r = 5; r <= 40; r += 5) {
    const rs = games.map(g => g.rows.find(x => x.round === r)).filter((x): x is SimRow => !!x);
    if (!rs.length) break;
    const avg = (f: (x: SimRow) => number) => (rs.reduce((a, x) => a + f(x), 0) / rs.length).toFixed(0);
    console.log(`${String(r).padStart(4)}  ${String(rs.length).padStart(6)}  ${avg(x => x.mobs).padStart(4)} ${avg(x => x.gold).padStart(5)} ${avg(x => x.wood).padStart(4)} ${avg(x => x.legends).padStart(5)} ${avg(x => x.stories).padStart(5)}`);
  }
  const lossRounds = new Map<number, number>();
  for (const g of lost) lossRounds.set(g.round, (lossRounds.get(g.round) ?? 0) + 1);
  console.log('진 라운드: ' + [...lossRounds].sort((a, b) => a[0] - b[0]).map(([r, c]) => `${r}:${c}`).join(' '));
}
