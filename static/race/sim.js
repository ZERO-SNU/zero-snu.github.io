// Pyodide 안의 작은 ROS(ros.py)와 시뮬레이터(engine.js)를 잇는다. 브라우저(worker.js)와 채점(tools/grade.mjs)이 함께 쓴다.
import { makeMap, race } from './engine.js';
export async function load(loadPyodide, source, options) {
  const py = await loadPyodide(options); await py.loadPackage(['numpy', 'pyyaml'], { messageCallback() { } });
  py.FS.writeFile('/home/pyodide/ros.py', source); const ros = py.pyimport('ros'); return { py, ros };
}
// 지도를 5 cm 격자로: 달릴 수 있는 곳이 0, 나머지가 1
function grid(m) {
  const k = 2, w = Math.floor(m.w / k), h = Math.floor(m.h / k), inside = (x, y) => m.raw.walls.reduce((c, W) => { for (let i = 0, j = W.length - 1; i < W.length; j = i++) if (W[i][1] > y !== W[j][1] > y && x < (W[j][0] - W[i][0]) * (y - W[i][1]) / (W[j][1] - W[i][1]) + W[i][0]) c = !c; return c; }, false);
  let s = ''; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = m.ox + (i + .5) * k * m.res, y = m.oy + (j + .5) * k * m.res; s += inside(x, y) && m.F[Math.min(m.h - 1, j * k + 1) * m.w + i * k + 1] > .03 ? 0 : 1; }
  return JSON.stringify([w, h, k * m.res, m.ox, m.oy, s]);
}
// teams: [{ team, files: {경로: 글}, cmd }]. say(차 번호, 글, 종류). generator 를 돌려주거나, 시작하지 못하면 이유를 던진다.
export async function open({ py, ros }, raw, teams, say, opt) {
  const m = open.map ??= makeMap(raw), g = open.grid ??= grid(m), all = teams.map(t => Object.values(t.files).join('\n')).join('\n');
  for (const [re, pkg] of [[/^\s*(from|import) scipy/m, 'scipy'], [/^\s*import cv2/m, 'opencv-python']]) if (re.test(all)) await py.loadPackage(pkg, { messageCallback() { } });
  ros.out = say;
  for (const [k, t] of teams.entries()) { const bad = ros.open_car(k, JSON.stringify(t.files), JSON.stringify(t.cmd || { kind: 'auto' }), g); if (bad) throw Error((teams.length > 1 ? t.team + ': ' : '') + bad); }
  return race(m, teams.map(t => ({ team: t.team, drive: ({ k, t, scan, pose, twist, wheel }) => { const r = ros.tick(k, t, new Uint8Array(scan.buffer), ...pose, ...twist, ...wheel); if (!r) return null; const o = r.toJs(); r.destroy(); return o; } })), opt);
}
