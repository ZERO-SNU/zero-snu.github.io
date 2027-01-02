// 팀 코드가 도는 쪽. 채점 때 심판(grade.mjs)과 따로 떨어진 프로그램으로 뜬다. 여기에는 점수도 상자 배치도 없고, 센서를 받아 명령을 돌려주기만 한다.
// 줄마다 JSON 하나: 처음은 { files, cmd, grid }, 그다음은 센서. 답은 { out, log }.   node player.mjs <ros.py 가 있는 폴더> <pyodide.mjs> [--fetch]
import fs from 'fs'; import readline from 'readline'; import { pathToFileURL as url } from 'url';
const [, , dir, lib, fetchOnly] = process.argv, { loadPyodide } = await import(url(lib));
const sim = await import(url(dir + '/sim.js')), env = await sim.load(loadPyodide, fs.readFileSync(dir + '/ros.py', 'utf8'), { stdout() { }, stderr() { } });
if (fetchOnly) { await env.py.loadPackage(['scipy', 'opencv-python', 'casadi']); process.exit(0); }      // 인터넷이 없는 곳에서 쓰려고 미리 받아 둔다
let log = [], ready = false; const send = o => { process.stdout.write(JSON.stringify({ ...o, log: log.slice(0, 200) }) + '\n'); log = []; }, say = (k, s, kind) => log.push([s, kind]);
for await (const line of readline.createInterface({ input: process.stdin })) {
  const q = JSON.parse(line);
  if (!ready) { ready = true; let bad; try { bad = await sim.start(env, 0, q, q.grid, say); } catch (e) { bad = String(e.message || e).split('\n').slice(-3).join(' '); } send({ bad }); continue; }
  const b = Buffer.from(q.scan, 'base64'); send({ out: sim.tick(env.ros, { ...q, scan: new Float32Array(new Uint8Array(b).buffer) }) });
}
