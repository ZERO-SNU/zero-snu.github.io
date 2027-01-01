// 최종 평가: 마감 시각에 공개되는 난수(drand)로 상자를 놓고, 마감 전에 올라온 코드를 7번 달린다. 마감 전에는 배치를 아무도 모르고, 끝난 뒤에는 누구나 다시 계산해 볼 수 있다.
//   node tools/final.mjs            마감 뒤 teams/final.json 을 만든다(.github/workflows/race-final.yml 이 부른다). gh 가 필요하다
//   node tools/final.mjs --try 글자 [팀 폴더] [결과 파일]   그 글자로 배치를 뽑아 미리 달려 본다
import fs from 'fs'; import os from 'os'; import path from 'path'; import { createHash } from 'crypto'; import { execFileSync as sh } from 'child_process'; import { fileURLToPath } from 'url'; import { makeMap } from '../static/race/engine.js';
export const DEADLINE = process.env.DEADLINE || '2027-01-10T15:00:00Z', COUNTS = [0, 3, 3, 3, 7, 7, 7];   // 한국 시각 1월 10일 24시(리허설은 환경 변수로 바꾼다). 맵마다의 상자 수
const GAP = 1, BOX = .15, APART = 45, START = 30, HALF = .4;   // 한쪽에 남길 틈 m, 상자 반폭 m, 상자끼리와 출발선 앞에 비울 웨이포인트(10 cm), 지나갈 길의 반폭 m
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sha = s => createHash('sha256').update(s).digest();
export const venue = () => makeMap(JSON.parse(fs.readFileSync(path.join(ROOT, 'static/race/maps/venue.json'))));

// 글자 하나에서 늘 같은 배치가 나온다. 상자: [x, y, 방향]
export function layouts(seed, m = venue()) {
  let k = 0; const rnd = () => sha(`${seed} ${k++}`).readUInt32BE() / 2 ** 32, L = m.line, n = L.length, near = (i, j) => Math.min((i - j + n) % n, (j - i + n) % n);
  const F = (x, y) => { const i = Math.floor((x - m.ox) / m.res), j = Math.floor((y - m.oy) / m.res); return i >= 0 && j >= 0 && i < m.w && j < m.h ? m.F[j * m.w + i] : 0; };
  const ray = (x, y, a) => { let t = 0; while (t < 5) { const d = F(x + t * Math.cos(a), y + t * Math.sin(a)); if (d < .02) break; t += Math.max(d * .9, .01); } return t; };
  const put = () => {      // 길 위의 아무 곳에서 한쪽 벽까지 정확히 GAP 이 남게 놓는다. 남은 쪽이 상자보다 좁거나 아주 넓은 곳은 쓰지 않는다
    const i = START + Math.floor(rnd() * (n - START)), p = L[i], a = L[(i + n - 2) % n], b = L[(i + 2) % n], h = Math.atan2(b[1] - a[1], b[0] - a[0]), side = h + (rnd() < .5 ? 1 : -1) * Math.PI / 2, free = ray(p[0], p[1], side), rest = ray(p[0], p[1], side + Math.PI), off = free - GAP - BOX, other = rest + off - BOX;
    return other < .1 || other > .8 ? null : { i, box: [p[0] + off * Math.cos(side), p[1] + off * Math.sin(side), h].map(q => Math.round(q * 1000) / 1000) };
  };
  return COUNTS.map(c => { for (; ;) { const got = []; for (let t = 0; got.length < c && t < 500; t++) { const q = put(); if (q && got.every(g => near(g.i, q.i) >= APART)) got.push(q); } const boxes = got.sort((a, b) => a.i - b.i).map(g => g.box); if (got.length === c && open(m, boxes)) return boxes; } });
}
// 폭 2 x HALF 의 길이 출발선에서 한 바퀴 돌아 이어지는가. 출발선 뒤에서 막고 앞에서 물을 부어 본다
export function open(m, boxes) {
  const s = 2, w = Math.floor(m.w / s), h = Math.floor(m.h / s), seen = new Uint8Array(w * h), L = m.line, n = L.length, at = ([x, y]) => [Math.floor((x - m.ox) / m.res / s), Math.floor((y - m.oy) / m.res / s)], cut = L[n - 5], ax = Math.atan2(L[n - 3][1] - cut[1], L[n - 3][0] - cut[0]);
  const free = (i, j) => {
    if (i < 0 || j < 0 || i >= w || j >= h || m.F[j * s * m.w + i * s] < HALF) return false; const x = m.ox + (i + .5) * s * m.res, y = m.oy + (j + .5) * s * m.res, u = (x - cut[0]) * Math.cos(ax) + (y - cut[1]) * Math.sin(ax), v = (y - cut[1]) * Math.cos(ax) - (x - cut[0]) * Math.sin(ax);
    return !(Math.abs(u) < .1 && Math.abs(v) < 1.5) && boxes.every(([a, b, r]) => { const X = x - a, Y = y - b; return Math.hypot(Math.max(Math.abs(X * Math.cos(r) + Y * Math.sin(r)) - BOX, 0), Math.max(Math.abs(Y * Math.cos(r) - X * Math.sin(r)) - BOX, 0)) >= HALF; });
  };
  const todo = [at(L[3])], end = at(L[n - 12]); while (todo.length) { const [i, j] = todo.pop(); if (!free(i, j) || seen[j * w + i]) continue; seen[j * w + i] = 1; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (seen[(end[1] + j) * w + end[0] + i]) return true; return false;
}
function grade(rounds, teams) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'final-')), out = path.join(d, 'board.json');
  sh(process.execPath, [path.join(ROOT, 'tools/grade.mjs'), teams, out], { stdio: 'inherit', env: { ...process.env, GH_TOKEN: '', ROUNDS: JSON.stringify(rounds) } });
  const b = JSON.parse(fs.readFileSync(out)); fs.rmSync(d, { recursive: true }); return b.teams.map(({ key, files, at, ...t }) => t);
}
// 마감 순간 main 에 있던 커밋. 커밋에 적힌 시각은 고칠 수 있어서 GitHub 가 적어 둔 push 시각으로 찾는다
export const last = (pushes, end) => pushes.filter(p => +new Date(p.timestamp) < +new Date(end)).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]?.after;
export const made = (file, seed) => { try { return JSON.parse(fs.readFileSync(file)).seed === seed; } catch { return false; } };
async function main() {
  const [mode, word, dir, file] = process.argv.slice(2);
  if (mode === '--try') { const rounds = layouts(word), teams = grade(rounds, dir || path.join(ROOT, 'teams')); if (file) fs.writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), seed: word, rounds, teams })); return; }
  if (Date.now() < +new Date(DEADLINE)) return console.log('아직 마감 전이다.');
  const file1 = path.join(ROOT, 'teams/final.json');
  const get = async u => { const r = await fetch('https://api.drand.sh/' + u); if (!r.ok) throw Error(`${r.status} ${u}`); return r.json(); }, { genesis_time: t0, period } = await get('info');
  const round = Math.ceil((new Date(DEADLINE) / 1000 - t0) / period) + 1, { randomness: seed, signature } = await get('public/' + round); if (sha(Buffer.from(signature, 'hex')).toString('hex') !== seed) throw Error('난수가 서명과 맞지 않는다');
  if (made(file1, seed)) return console.log('이미 최종 결과가 있다.');      // 마감 전에 미리 올린 파일은 난수를 알 수 없어서 여기에 걸리지 않고 덮어쓴다
  const commit = last(JSON.parse(sh('gh', ['api', '--paginate', '--slurp', `repos/${process.env.GITHUB_REPOSITORY}/activity?ref=refs/heads/main&time_period=month&per_page=100`], { maxBuffer: 1 << 28 })).flat(), DEADLINE); if (!commit) throw Error('마감 전 커밋을 찾지 못했다');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'teams-')); sh('git', ['worktree', 'add', '--detach', d, commit], { cwd: ROOT, stdio: 'inherit' });
  const rounds = layouts(seed); fs.rmSync(file1, { force: true }); fs.writeFileSync(file1, JSON.stringify({ at: new Date().toISOString(), commit, drand: round, seed, rounds, teams: grade(rounds, path.join(d, 'teams')) }, null, 1));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
