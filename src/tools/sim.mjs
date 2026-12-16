// Node 는 확장자 없는 TS import 를 못 풀어서, 설치된 Vite 로 sim.ts 를 불러 돌린다
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { main } = await server.ssrLoadModule('/tools/sim.ts');
main(Number(process.argv[2] ?? 20));
await server.close();
