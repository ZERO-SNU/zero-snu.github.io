// Pyodide 안의 작은 ROS(ros.py)와 시뮬레이터(engine.js)를 잇는다. 브라우저(worker.js)와 채점(tools/grade.mjs)이 함께 쓴다.
import { makeMap, race } from './engine.js';
export async function load(loadPyodide, source, options) {
  const py = await loadPyodide(options); await py.loadPackage(['numpy', 'pyyaml'], { messageCallback() { } });
  py.FS.writeFile('/home/pyodide/ros.py', source); const ros = py.pyimport('ros'); return { py, ros };
}
// 지도를 5 cm 격자로: 달릴 수 있는 곳이 0, 나머지가 1
export function grid(m) {
  const k = 2, w = Math.floor(m.w / k), h = Math.floor(m.h / k), inside = (x, y) => m.raw.walls.reduce((c, W) => { for (let i = 0, j = W.length - 1; i < W.length; j = i++) if (W[i][1] > y !== W[j][1] > y && x < (W[j][0] - W[i][0]) * (y - W[i][1]) / (W[j][1] - W[i][1]) + W[i][0]) c = !c; return c; }, false);
  let s = ''; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = m.ox + (i + .5) * k * m.res, y = m.oy + (j + .5) * k * m.res; s += inside(x, y) && m.F[Math.min(m.h - 1, j * k + 1) * m.w + i * k + 1] > .03 ? 0 : 1; }
  return JSON.stringify([w, h, k * m.res, m.ox, m.oy, s]);
}
// 팀 코드를 놓고 노드를 띄운다. 시작하지 못하면 이유를 돌려준다.
export async function start({ py, ros }, k, { files, cmd }, map, say) {
  const all = Object.values(files).join('\n'); for (const [re, pkg] of [[/^\s*(from|import) scipy/m, 'scipy'], [/^\s*import cv2/m, 'opencv-python'], [/^\s*(from|import) casadi/m, 'casadi']]) if (re.test(all)) await py.loadPackage(pkg, { messageCallback() { } });
  ros.out = say; return ros.open_car(k, JSON.stringify(files), JSON.stringify(cmd || { kind: 'auto' }), map);
}
// 센서를 한 번 보내고 [속도, 핸들, 새 명령인가, 계산 시간(초)]을 받는다. 노드가 모두 죽었으면 null
export function tick(ros, { k, t, scan, pose, twist, wheel }) { const r = ros.tick(k, t, new Uint8Array(scan.buffer, scan.byteOffset, scan.byteLength), ...pose, ...twist, ...wheel); if (!r) return null; const o = r.toJs(); r.destroy(); return o; }
// 연산 밀림: 스캔 한 번의 계산 시간이 최근 1초 평균 LIMIT 를 넘으면, 걸린 시간만큼 명령이 늦게 나가고 그동안의 스캔을 버린다. 심판 쪽에서 센다.
// ask: 센서를 넘기고 tick 의 답을 받는 generator. ros: 이 컴퓨터의 빠르기를 재는 데 쓴다. 팀 코드와 섞이지 않은 것이어야 한다.
export const LIMIT = .015;
export function pace(ask, ros, warn) {
  let drive = null, at = 0, next = null, due = 0, lag = 0, total = 0, n = 0, recent = 0; const costs = []; for (let i = 0; i < 20; i++) ros.bench();
  return function* (input) {
    const t = input.t;
    if (t < due - 1e-9) lag++; else {
      if (next) { drive = next; at = t; next = null; } due = 0;
      const r = yield* ask(input); if (!r) return null; const [v, s, fresh, spent] = r, old = [drive, at]; if (fresh) { drive = [v, s]; at = t; }
      if (n % 10 === 0) ros.bench(); const cost = spent * ros.scale(); total += cost; n++;
      if (t >= 1) { costs.push(cost); if (costs.length > 40) costs.shift(); } recent = costs.length === 40 ? costs.reduce((a, b) => a + b) / 40 : 0;      // 출발하고 1초는 준비 시간이라 뺀다
      if (recent > LIMIT) { if (!lag) warn(`[WARN] 연산 밀림: 스캔 한 번에 평균 ${(recent * 1000).toFixed(0)} ms 걸린다 (제한 ${LIMIT * 1000} ms)`); due = t + recent; lag++; if (fresh) { next = drive;[drive, at] = old; } }
    }
    return [...(drive && t - at < .3 ? drive : [0, 0]), recent * 1000, total / Math.max(1, n) * 1000, lag * .025];      // 명령이 0.3초 끊기면 실제 차처럼 선다
  };
}
// teams: [{ team, files: {경로: 글}, cmd }]. say(차 번호, 글, 종류). generator 를 돌려주거나, 시작하지 못하면 이유를 던진다.
export async function open(env, raw, teams, say, opt) {
  const m = open.map ??= makeMap(raw), g = open.grid ??= grid(m);
  for (const [k, t] of teams.entries()) { const bad = await start(env, k, t, g, say); if (bad) throw Error((teams.length > 1 ? t.team + ': ' : '') + bad); }
  return race(m, teams.map((t, k) => ({ team: t.team, drive: pace(function* (q) { return tick(env.ros, q); }, env.ros, s => say(k, s, '')) })), opt);
}
